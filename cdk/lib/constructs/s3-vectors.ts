import * as cdk from 'aws-cdk-lib';
import * as bedrock from 'aws-cdk-lib/aws-bedrock';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as custom_resources from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';
import * as path from 'path';

// --- Vector Bucket ---

export interface VectorBucketProps {
  readonly vectorBucketName: string;
  readonly encryptionConfiguration?: { sseType: 'AES256' | 'aws:kms' };
}

export class VectorBucket extends Construct {
  public readonly vectorBucketName: string;
  public readonly vectorBucketArn: string;

  constructor(scope: Construct, id: string, props: VectorBucketProps) {
    super(scope, id);

    const region = cdk.Stack.of(this).region;
    const account = cdk.Stack.of(this).account;

    const handler = new NodejsFunction(this, 'Handler', {
      runtime: lambda.Runtime.NODEJS_22_X,
      entry: path.join(__dirname, '../../custom-resource/s3-vectors-handler.ts'),
      handler: 'handler',
      timeout: cdk.Duration.minutes(5),
      depsLockFilePath: path.join(__dirname, '../../custom-resource/s3vectors-package-lock.json'),
      bundling: {
        nodeModules: ['@aws-sdk/client-s3vectors'],
      },
    });

    handler.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3vectors:CreateVectorBucket', 's3vectors:DeleteVectorBucket', 's3vectors:ListIndexes', 's3vectors:DeleteIndex'],
      resources: ['*'],
    }));

    const provider = new custom_resources.Provider(this, 'Provider', {
      onEventHandler: handler,
    });

    const cr = new cdk.CustomResource(this, 'Resource', {
      serviceToken: provider.serviceToken,
      properties: {
        resourceType: 'VectorBucket',
        vectorBucketName: props.vectorBucketName,
        encryptionConfiguration: props.encryptionConfiguration,
      },
    });

    this.vectorBucketName = cr.getAttString('VectorBucketName');
    this.vectorBucketArn = `arn:aws:s3vectors:${region}:${account}:bucket/${props.vectorBucketName}`;
  }
}

// --- Vector Index ---

export interface VectorIndexProps {
  readonly vectorBucketName: string;
  readonly indexName: string;
  readonly dataType: 'float32';
  readonly dimension: number;
  readonly distanceMetric: 'euclidean' | 'cosine';
  readonly metadataConfiguration?: { nonFilterableMetadataKeys: string[] };
}

export class VectorIndex extends Construct {
  public readonly indexArn: string;
  public readonly indexName: string;

  constructor(scope: Construct, id: string, props: VectorIndexProps) {
    super(scope, id);

    const region = cdk.Stack.of(this).region;
    const account = cdk.Stack.of(this).account;

    const handler = new NodejsFunction(this, 'Handler', {
      runtime: lambda.Runtime.NODEJS_22_X,
      entry: path.join(__dirname, '../../custom-resource/s3-vectors-handler.ts'),
      handler: 'handler',
      timeout: cdk.Duration.minutes(5),
      depsLockFilePath: path.join(__dirname, '../../custom-resource/s3vectors-package-lock.json'),
      bundling: {
        nodeModules: ['@aws-sdk/client-s3vectors'],
      },
    });

    const bucketArn = `arn:aws:s3vectors:${region}:${account}:bucket/${props.vectorBucketName}`;
    const indexArn = `${bucketArn}/index/${props.indexName}`;
    handler.addToRolePolicy(new iam.PolicyStatement({
      actions: ['s3vectors:CreateIndex', 's3vectors:DeleteIndex'],
      resources: [bucketArn, indexArn],
    }));

    const provider = new custom_resources.Provider(this, 'Provider', {
      onEventHandler: handler,
    });

    const cr = new cdk.CustomResource(this, 'Resource', {
      serviceToken: provider.serviceToken,
      properties: {
        resourceType: 'VectorIndex',
        vectorBucketName: props.vectorBucketName,
        indexName: props.indexName,
        dataType: props.dataType,
        dimension: props.dimension,
        distanceMetric: props.distanceMetric,
        metadataConfiguration: props.metadataConfiguration,
      },
    });

    this.indexName = props.indexName;
    this.indexArn = `arn:aws:s3vectors:${region}:${account}:bucket/${props.vectorBucketName}/index/${props.indexName}`;
  }
}

// --- Knowledge Base ---

export interface VectorKnowledgeBaseProps {
  readonly knowledgeBaseName: string;
  readonly vectorBucketArn: string;
  readonly indexArn: string;
  readonly knowledgeBaseConfiguration: {
    readonly embeddingModelArn: string;
    readonly embeddingDataType?: string;
    readonly dimensions?: string;
  };
  readonly description?: string;
}

export class VectorKnowledgeBase extends Construct {
  public readonly knowledgeBaseId: string;
  public readonly role: iam.Role;

  constructor(scope: Construct, id: string, props: VectorKnowledgeBaseProps) {
    super(scope, id);

    const region = cdk.Stack.of(this).region;
    const account = cdk.Stack.of(this).account;

    // Create KB role
    this.role = new iam.Role(this, 'Role', {
      assumedBy: new iam.ServicePrincipal('bedrock.amazonaws.com', {
        conditions: {
          StringEquals: { 'aws:SourceAccount': account },
          ArnLike: { 'aws:SourceArn': `arn:aws:bedrock:${region}:${account}:knowledge-base/*` },
        },
      }),
    });

    this.role.addToPolicy(new iam.PolicyStatement({
      actions: ['bedrock:InvokeModel'],
      resources: [props.knowledgeBaseConfiguration.embeddingModelArn],
    }));

    this.role.addToPolicy(new iam.PolicyStatement({
      actions: ['s3vectors:CreateIndex', 's3vectors:GetIndex', 's3vectors:ListIndexes',
        's3vectors:PutVectors', 's3vectors:GetVectors', 's3vectors:DeleteVectors',
        's3vectors:QueryVectors', 's3vectors:ListVectors'],
      resources: [props.vectorBucketArn, props.indexArn, `${props.vectorBucketArn}/*`],
    }));

    const kb = new bedrock.CfnKnowledgeBase(this, 'KnowledgeBase', {
      name: props.knowledgeBaseName,
      description: props.description,
      roleArn: this.role.roleArn,
      knowledgeBaseConfiguration: {
        type: 'VECTOR',
        vectorKnowledgeBaseConfiguration: {
          embeddingModelArn: props.knowledgeBaseConfiguration.embeddingModelArn,
          embeddingModelConfiguration: {
            bedrockEmbeddingModelConfiguration: {
              dimensions: props.knowledgeBaseConfiguration.dimensions
                ? parseInt(props.knowledgeBaseConfiguration.dimensions)
                : undefined,
              embeddingDataType: props.knowledgeBaseConfiguration.embeddingDataType,
            },
          },
        },
      },
      storageConfiguration: {
        type: 'S3_VECTORS',
        s3VectorsConfiguration: {
          vectorBucketArn: props.vectorBucketArn,
          indexArn: props.indexArn,
        },
      },
    });

    // Ensure the KB depends on the role (and its policies) being fully created
    kb.node.addDependency(this.role);

    this.knowledgeBaseId = kb.attrKnowledgeBaseId;
  }
}
