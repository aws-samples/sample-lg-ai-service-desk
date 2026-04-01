import { CustomResource, Duration, RemovalPolicy } from 'aws-cdk-lib';
import { Repository } from 'aws-cdk-lib/aws-ecr';
import { DockerImageAsset, Platform } from 'aws-cdk-lib/aws-ecr-assets';
import {
  Effect,
  ManagedPolicy,
  PolicyStatement,
  Role,
  ServicePrincipal,
} from 'aws-cdk-lib/aws-iam';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import * as kms from 'aws-cdk-lib/aws-kms';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
} from 'aws-cdk-lib/aws-s3';
import { Provider } from 'aws-cdk-lib/custom-resources';
import { Construct } from 'constructs';
import * as path from 'path';

export interface AgentCoreConstructProps {
  readonly stackName: string;
  readonly account: string;
  readonly region: string;
  readonly documentsTableName: string;
  readonly knowledgeBaseId: string;
  readonly appSyncEventsHttpEndpoint?: string;
  readonly appSyncEventsApiId?: string;
  readonly runtimePath?: string;
  readonly encryptionKey?: kms.IKey;
  readonly guardrailId?: string;
  readonly guardrailVersion?: string;
}

export class AgentCoreConstruct extends Construct {
  public readonly fileBucket: Bucket;
  public readonly agentCoreRuntime: CustomResource;
  public readonly agentCoreRole: Role;

  constructor(scope: Construct, id: string, props: AgentCoreConstructProps) {
    super(scope, id);

    // Create S3 bucket for file storage with KMS encryption
    this.fileBucket = new Bucket(this, 'AgentCoreFileBucket', {
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      encryption: props.encryptionKey
        ? BucketEncryption.KMS
        : BucketEncryption.S3_MANAGED,
      encryptionKey: props.encryptionKey,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    // Create Docker image asset
    const runtimeDirectory = props.runtimePath 
      ? path.join(__dirname, '../../../', props.runtimePath.replace('../', '')) 
      : path.join(__dirname, '../../../runtime');
    
    console.log('=== Runtime Directory Configuration ===');
    console.log('runtimePath prop:', props.runtimePath);
    console.log('Resolved directory:', runtimeDirectory);
    console.log('======================================');
      
    const dockerAsset = new DockerImageAsset(this, 'AgentCoreRuntimeImage', {
      directory: runtimeDirectory,
      platform: Platform.LINUX_ARM64,
      buildArgs: {
        '--platform': 'linux/arm64',
      },
    });

    // Create ECR repository
    const repository = new Repository(this, 'AgentCoreRepository', {
      // repositoryName: `min-agent-core-${props.stackName.toLowerCase()}`,
      imageScanOnPush: true,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Create IAM role for Agent Core Runtime
    this.agentCoreRole = new Role(this, 'AgentCoreRuntimeRole', {
      assumedBy: new ServicePrincipal('bedrock-agentcore.amazonaws.com', {
        conditions: {
          StringEquals: {
            'aws:SourceAccount': props.account,
          },
          ArnLike: {
            'aws:SourceArn': `arn:aws:bedrock-agentcore:${props.region}:${props.account}:*`,
          },
        },
      }),
      managedPolicies: [
        ManagedPolicy.fromAwsManagedPolicyName(
          'service-role/AWSLambdaBasicExecutionRole'
        ),
        ManagedPolicy.fromAwsManagedPolicyName(
          'AmazonEC2ContainerRegistryReadOnly'
        ),
      ],
    });

    // Add Bedrock permissions (model invocation + guardrails)
    this.agentCoreRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          'bedrock:InvokeModel',
          'bedrock:InvokeModelWithResponseStream',
          'bedrock:ApplyGuardrail',
        ],
        resources: ['*'],
      })
    );

    // Add comprehensive ECR permissions for Agent Core Runtime
    this.agentCoreRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          'ecr:GetAuthorizationToken',
          'ecr:BatchCheckLayerAvailability',
          'ecr:GetDownloadUrlForLayer',
          'ecr:BatchGetImage',
          'ecr:DescribeRepositories',
          'ecr:DescribeImages',
        ],
        resources: ['*'],
      })
    );

    // Add CloudWatch Logs permissions
    const logGroupArn = `arn:aws:logs:${props.region}:${props.account}:log-group:/aws/bedrock-agentcore/runtimes/*`;
    
    this.agentCoreRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['logs:CreateLogGroup', 'logs:CreateLogStream', 'logs:PutLogEvents'],
        resources: [logGroupArn, `${logGroupArn}:*`],
      })
    );

    // Add S3 permissions
    this.fileBucket.grantReadWrite(this.agentCoreRole);

    // Add DynamoDB permissions
    this.agentCoreRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          'dynamodb:PutItem',
          'dynamodb:GetItem',
          'dynamodb:UpdateItem',
          'dynamodb:DeleteItem',
          'dynamodb:Scan',
        ],
        resources: [`arn:aws:dynamodb:${props.region}:${props.account}:table/${props.documentsTableName}`],
      })
    );

    // Add Bedrock Knowledge Base permissions
    this.agentCoreRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          'bedrock:Retrieve',
          'bedrock:RetrieveAndGenerate',
        ],
        resources: [`arn:aws:bedrock:${props.region}:${props.account}:knowledge-base/${props.knowledgeBaseId}`],
      })
    );

    // Add AppSync Events publish permissions
    if (props.appSyncEventsApiId) {
      this.agentCoreRole.addToPolicy(
        new PolicyStatement({
          effect: Effect.ALLOW,
          actions: [
            'appsync:EventPublish',
          ],
          resources: [
            `arn:aws:appsync:${props.region}:${props.account}:apis/${props.appSyncEventsApiId}/*`,
          ],
        })
      );
    }

    // Create IAM role for Custom Resource Lambda with Administrator access
    const customResourceRole = new Role(this, 'CustomResourceRole', {
      assumedBy: new ServicePrincipal('lambda.amazonaws.com'),
      managedPolicies: [
        ManagedPolicy.fromAwsManagedPolicyName(
          'service-role/AWSLambdaBasicExecutionRole'
        ),
        ManagedPolicy.fromAwsManagedPolicyName('AdministratorAccess'),
      ],
    });

    // Create Custom Resource Lambda function
    const customResourceFunction = new NodejsFunction(this, 'CustomResourceFunction', {
      runtime: Runtime.NODEJS_20_X,
      handler: 'handler',
      entry: path.join(__dirname, '../../custom-resource/index.ts'),
      timeout: Duration.minutes(10),
      role: customResourceRole,
      depsLockFilePath: path.join(__dirname, '../../custom-resource/agentcore-package-lock.json'),
      bundling: {
        nodeModules: ['@aws-sdk/client-bedrock-agentcore-control'],
      },
    });

    // Create Custom Resource Provider
    const provider = new Provider(this, 'CustomResourceProvider', {
      onEventHandler: customResourceFunction,
    });

    // Create Agent Core Runtime
    this.agentCoreRuntime = new CustomResource(this, 'AgentCoreRuntime', {
      serviceToken: provider.serviceToken,
      properties: {
        AgentCoreRuntimeName: `ServiceDeskRuntime_${props.stackName.replace(/-/g, '_')}`,
        RoleArn: this.agentCoreRole.roleArn,
        NetworkMode: 'PUBLIC',
        ServerProtocol: 'HTTP',
        CustomConfig: {
          containerImageUri: dockerAsset.imageUri,
          environmentVariables: {
            FILE_BUCKET: this.fileBucket.bucketName,
            AWS_REGION: props.region,
            DOCUMENTS_TABLE_NAME: props.documentsTableName,
            KNOWLEDGE_BASE_ID: props.knowledgeBaseId,
            LOG_LEVEL: 'DEBUG',
            ...(props.appSyncEventsHttpEndpoint && {
              APPSYNC_EVENTS_HTTP_ENDPOINT: props.appSyncEventsHttpEndpoint,
            }),
            ...(props.appSyncEventsApiId && {
              APPSYNC_EVENTS_API_ID: props.appSyncEventsApiId,
            }),
            APPSYNC_CHANNEL_NAMESPACE: 'logs',
            ...(props.guardrailId && {
              GUARDRAIL_ID: props.guardrailId,
            }),
            ...(props.guardrailVersion && {
              GUARDRAIL_VERSION: props.guardrailVersion,
            }),
          },
        },
      },
    });
  }
}
