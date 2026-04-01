import * as cdk from 'aws-cdk-lib';
import * as bedrock from 'aws-cdk-lib/aws-bedrock';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import { Construct } from 'constructs';
import { AgentCoreConstruct } from './constructs/agent-core-construct';
import { AppSyncEventsConstruct } from './constructs/appsync-events';
import { Auth } from './constructs/auth';
import { Documents } from './constructs/documents';
import { Encryption } from './constructs/encryption';
import { Frontend } from './constructs/frontend';
import { Guardrails } from './constructs/guardrails';
import { VectorBucket, VectorIndex, VectorKnowledgeBase } from './constructs/s3-vectors';
import { Waf } from './constructs/waf';

export class ServiceDeskStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Create KMS encryption key
    const encryption = new Encryption(this, 'Encryption');

    // Create Bedrock Guardrails
    const guardrails = new Guardrails(this, 'Guardrails');

    // Create WAF WebACL (must be us-east-1 for CloudFront)
    const waf = new Waf(this, 'Waf');

    // Create documents table with KMS encryption
    const documents = new Documents(this, 'Documents', {
      encryptionKey: encryption.key,
    });

    // Create authentication resources (without AppSync Events API ID first)
    const auth = new Auth(this, 'Auth', {
      documentsTable: documents.documentsTable,
    });

    // Create AppSync Events API
    const appSyncEvents = new AppSyncEventsConstruct(this, 'AppSyncEvents', {
      stackName: this.stackName,
      userPool: auth.userPool,
    });

    // Add AppSync Events subscribe permissions to authenticated role
    auth.identityPool.authenticatedRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        actions: [
          'appsync:EventConnect',
          'appsync:EventSubscribe',
        ],
        resources: [
          `arn:aws:appsync:${this.region}:${this.account}:apis/${appSyncEvents.api.apiId}/*`,
        ],
      })
    );





    // Add Polly permissions to authenticated role
    auth.identityPool.authenticatedRole.attachInlinePolicy(
      new iam.Policy(this, 'PollyAccess', {
        document: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                'polly:SynthesizeSpeech',
              ],
              resources: ['*'],
            }),
          ],
        }),
      })
    );

    // Vector bucket and index setup (before Agent Core)
    const vectorBucket = new VectorBucket(this, 'VectorBucket', {
      vectorBucketName: `vector-search-api-${this.account}-${this.region}`,
      encryptionConfiguration: {
        sseType: 'AES256'
      }
    });

    // Document Storage Bucket - for storing source documents
    const documentBucket = new s3.Bucket(this, 'DocumentBucket', {
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // For development - change for production
    });

    const vectorIndex = new VectorIndex(this, 'VectorIndex', {
      vectorBucketName: vectorBucket.vectorBucketName,
      indexName: 'document-embeddings',
      dataType: 'float32',
      dimension: 1024,
      distanceMetric: 'cosine',
      metadataConfiguration: {
        nonFilterableMetadataKeys: ['source', 'title', 'createdAt']
      }
    });

    vectorIndex.node.addDependency(vectorBucket);

    const knowledgeBase = new VectorKnowledgeBase(this, 'KnowledgeBase', {
      knowledgeBaseName: `vector-search-kb-${this.account}-${this.region}`,
      vectorBucketArn: vectorBucket.vectorBucketArn,
      indexArn: vectorIndex.indexArn,
      knowledgeBaseConfiguration: {
        embeddingModelArn: `arn:aws:bedrock:${this.region}::foundation-model/amazon.titan-embed-text-v2:0`,
        embeddingDataType: 'FLOAT32',
        dimensions: '1024'
      },
      description: 'Knowledge base for vector similarity search using S3 Vectors and Titan embeddings',
    });

    documentBucket.grantReadWrite(knowledgeBase.role);
    knowledgeBase.node.addDependency(vectorIndex);
    knowledgeBase.node.addDependency(vectorBucket);

    // Create a custom data source for the knowledge base
    const dataSource = new bedrock.CfnDataSource(this, 'DocumentDataSource', {
      knowledgeBaseId: knowledgeBase.knowledgeBaseId,
      name: 'document-data-source',
      dataSourceConfiguration: {
        type: 'S3',
        s3Configuration: {
          bucketArn: documentBucket.bucketArn,
          inclusionPrefixes: ['documents/'] // Only process files in 'documents/' folder
        }
      },
      // Configure how documents are processed
      vectorIngestionConfiguration: {
        chunkingConfiguration: {
          chunkingStrategy: 'FIXED_SIZE',
          fixedSizeChunkingConfiguration: {
            maxTokens: 300,
            overlapPercentage: 20
          }
        }
      },
      description: 'Data source for processing documents in S3 bucket',
      serverSideEncryptionConfiguration: {
        kmsKeyArn: undefined // Use default encryption
      }
    });

    // Ensure data source depends on knowledge base
    dataSource.node.addDependency(knowledgeBase);

    // Get runtime path from context (default to '../runtime')
    const runtimePath = this.node.tryGetContext('runtimePath') || '../runtime';

    // Create Agent Core construct
    const agentCore = new AgentCoreConstruct(this, 'AgentCore', {
      stackName: this.stackName,
      account: this.account,
      region: this.region,
      documentsTableName: documents.documentsTable.tableName,
      knowledgeBaseId: knowledgeBase.knowledgeBaseId,
      appSyncEventsHttpEndpoint: appSyncEvents.httpEndpoint,
      appSyncEventsApiId: appSyncEvents.api.apiId,
      runtimePath: runtimePath,
      encryptionKey: encryption.key,
      guardrailId: guardrails.guardrailId,
      guardrailVersion: guardrails.guardrailVersion,
    });

    // Grant Agent Core role KMS permissions
    encryption.key.grantEncryptDecrypt(agentCore.agentCoreRole);

    // Grant Cognito authenticated role KMS permissions for DynamoDB access
    encryption.key.grantEncryptDecrypt(auth.identityPool.authenticatedRole);

    // Grant Agent Core permission to publish to AppSync Events
    appSyncEvents.api.grantPublish(agentCore.agentCoreRole);

    // Create frontend with authentication and WAF
    new Frontend(this, 'Frontend', {
      webAclId: waf.webAcl.attrArn,
      questionStreamFunctionArn: agentCore.agentCoreRuntime.getAttString('AgentCoreRuntimeArn'),
      idPoolId: auth.identityPool.identityPoolId,
      userPoolId: auth.userPool.userPoolId,
      userPoolClientId: auth.userPoolClient.userPoolClientId,
      fileBucketName: agentCore.fileBucket.bucketName,
      documentsTableName: documents.documentsTable.tableName,
      appSyncEventsHttpEndpoint: appSyncEvents.httpEndpoint,
      appSyncEventsRealtimeEndpoint: appSyncEvents.realtimeEndpoint,
      appSyncEventsApiId: appSyncEvents.api.apiId,
    });

    // Output the Agent Core Runtime ARN
    new cdk.CfnOutput(this, 'AgentCoreRuntimeArn', {
      value: agentCore.agentCoreRuntime.getAttString('AgentCoreRuntimeArn'),
      description: 'ARN of the created Agent Core Runtime',
    });

    // Output the S3 bucket name
    new cdk.CfnOutput(this, 'FileBucketName', {
      value: agentCore.fileBucket.bucketName,
      description: 'S3 bucket for file storage',
    });

    // Output the DynamoDB table name
    new cdk.CfnOutput(this, 'DocumentsTableName', {
      value: documents.documentsTable.tableName,
      description: 'DynamoDB table for documents',
    });

    // Output the Knowledge Base ID
    new cdk.CfnOutput(this, 'KnowledgeBaseId', {
      value: knowledgeBase.knowledgeBaseId,
      description: 'Bedrock Knowledge Base ID',
    });

    // Output the Document Bucket name
    new cdk.CfnOutput(this, 'DocumentBucketName', {
      value: documentBucket.bucketName,
      description: 'S3 bucket for knowledge base documents',
    });

    // Output AppSync Events API endpoints
    new cdk.CfnOutput(this, 'AppSyncEventsHttpEndpoint', {
      value: appSyncEvents.httpEndpoint,
      description: 'AppSync Events API HTTP endpoint',
    });

    new cdk.CfnOutput(this, 'AppSyncEventsRealtimeEndpoint', {
      value: appSyncEvents.realtimeEndpoint,
      description: 'AppSync Events API Realtime endpoint',
    });

    new cdk.CfnOutput(this, 'AppSyncEventsApiId', {
      value: appSyncEvents.api.apiId,
      description: 'AppSync Events API ID',
    });


  }
}
