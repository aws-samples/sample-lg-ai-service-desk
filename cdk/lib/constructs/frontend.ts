import { CfnOutput, Duration, RemovalPolicy, Stack } from 'aws-cdk-lib';
import {
  Distribution,
  OriginAccessIdentity,
} from 'aws-cdk-lib/aws-cloudfront';
import { S3BucketOrigin } from 'aws-cdk-lib/aws-cloudfront-origins';
import {
  BlockPublicAccess,
  Bucket,
  BucketEncryption,
} from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { NodejsBuild } from 'deploy-time-build';

export interface FrontendProps {
  readonly questionStreamFunctionArn: string;
  readonly idPoolId: string;
  readonly userPoolId: string;
  readonly userPoolClientId: string;
  readonly fileBucketName: string;
  readonly documentsTableName: string;
  readonly appSyncEventsHttpEndpoint: string;
  readonly appSyncEventsRealtimeEndpoint: string;
  readonly appSyncEventsApiId: string;
  readonly webAclId?: string;
}

export class Frontend extends Construct {
  readonly distribution: Distribution;
  constructor(scope: Construct, id: string, props: FrontendProps) {
    super(scope, id);

    const assetBucket = new Bucket(this, 'AssetBucket', {
      encryption: BucketEncryption.S3_MANAGED,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
    });

    const originAccessIdentity = new OriginAccessIdentity(
      this,
      'OriginAccessIdentity'
    );



    const distribution = new Distribution(this, 'Distribution', {
      defaultRootObject: 'index.html',
      webAclId: props.webAclId,
      defaultBehavior: {
        origin: S3BucketOrigin.withOriginAccessIdentity(assetBucket, {
          originAccessIdentity,
        }),
      },
      errorResponses: [
        {
          httpStatus: 404,
          ttl: Duration.seconds(0),
          responseHttpStatus: 200,
          responsePagePath: '/',
        },
        {
          httpStatus: 403,
          ttl: Duration.seconds(0),
          responseHttpStatus: 200,
          responsePagePath: '/',
        },
      ],
    });

    new NodejsBuild(this, 'ReactBuild', {
      assets: [
        {
          path: '../web',
          exclude: [
            '.git',
            '.gitignore',
            '*.md',
            'LICENSE',
            'node_modules',
            'packages/cdk/**/*',
            'packages/web/dist',
            'packages/web/node_modules',
          ],
        },
      ],
      buildCommands: ['npm ci', 'npm run build'],
      buildEnvironment: {
        VITE_APP_REGION: Stack.of(this).region,
        VITE_APP_MODEL_REGION: Stack.of(this).region,
        VITE_APP_IDENTITY_POOL_ID: props.idPoolId,
        VITE_APP_USER_POOL_ID: props.userPoolId,
        VITE_APP_USER_POOL_CLIENT_ID: props.userPoolClientId,
        VITE_APP_AGENT_CORE_RUNTIME_ARN: props.questionStreamFunctionArn,
        VITE_APP_FILE_BUCKET_NAME: props.fileBucketName,
        VITE_APP_DOCUMENTS_TABLE_NAME: props.documentsTableName,
        VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT: props.appSyncEventsHttpEndpoint,
        VITE_APP_APPSYNC_EVENTS_REALTIME_ENDPOINT: props.appSyncEventsRealtimeEndpoint,
        VITE_APP_APPSYNC_EVENTS_API_ID: props.appSyncEventsApiId,
        VITE_APP_USE_LOCAL_API: 'false',
      },
      outputSourceDirectory: './dist',
      destinationBucket: assetBucket,
      distribution,
    });

    new CfnOutput(this, 'CloudFrontURL', {
      description: 'CloudFrontURL',
      value: `https://${distribution.distributionDomainName}`,
    });
    this.distribution = distribution;
  }
}
