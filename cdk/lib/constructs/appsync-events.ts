import * as appsync from 'aws-cdk-lib/aws-appsync';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import { Construct } from 'constructs';

export interface AppSyncEventsConstructProps {
  stackName: string;
  userPool: cognito.IUserPool;
}

export class AppSyncEventsConstruct extends Construct {
  public readonly api: appsync.EventApi;
  public readonly channelNamespace: appsync.ChannelNamespace;
  public readonly httpEndpoint: string;
  public readonly realtimeEndpoint: string;

  constructor(scope: Construct, id: string, props: AppSyncEventsConstructProps) {
    super(scope, id);

    // Cognito User Pool認証プロバイダー
    const cognitoAuthProvider: appsync.AppSyncAuthProvider = {
      authorizationType: appsync.AppSyncAuthorizationType.USER_POOL,
      cognitoConfig: {
        userPool: props.userPool,
      },
    };

    // IAM認証プロバイダー
    const iamAuthProvider: appsync.AppSyncAuthProvider = {
      authorizationType: appsync.AppSyncAuthorizationType.IAM,
    };

    // AppSync Events API作成（L2 Construct）
    this.api = new appsync.EventApi(this, 'EventsApi', {
      apiName: `${props.stackName}-events-api`,
      authorizationConfig: {
        authProviders: [cognitoAuthProvider, iamAuthProvider],
        connectionAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
        defaultPublishAuthModeTypes: [appsync.AppSyncAuthorizationType.IAM],
        defaultSubscribeAuthModeTypes: [appsync.AppSyncAuthorizationType.USER_POOL],
      },
    });

    // Channel Namespace作成（L2 Construct）
    this.channelNamespace = this.api.addChannelNamespace('logs');

    // エンドポイント取得
    // httpDns形式: xxxxx.appsync-api.region.amazonaws.com
    this.httpEndpoint = `https://${this.api.httpDns}/event`;
    this.realtimeEndpoint = `wss://${this.api.realtimeDns}/event/realtime`;
  }
}
