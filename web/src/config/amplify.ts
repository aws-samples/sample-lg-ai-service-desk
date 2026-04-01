import { Amplify } from 'aws-amplify';

const amplifyConfig: Record<string, unknown> = {
  Auth: {
    Cognito: {
      userPoolId: import.meta.env.VITE_APP_USER_POOL_ID,
      userPoolClientId: import.meta.env.VITE_APP_USER_POOL_CLIENT_ID,
      identityPoolId: import.meta.env.VITE_APP_IDENTITY_POOL_ID,
    },
  },
};

// AppSync Events APIの設定を追加（環境変数が設定されている場合のみ）
if (import.meta.env.VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT) {
  amplifyConfig.API = {
    Events: {
      endpoint: import.meta.env.VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT,
      region: import.meta.env.VITE_APP_REGION || 'us-east-1',
      defaultAuthMode: 'userPool',
    },
  };
  
  console.log('AppSync Events API設定:', {
    endpoint: import.meta.env.VITE_APP_APPSYNC_EVENTS_HTTP_ENDPOINT,
    region: import.meta.env.VITE_APP_REGION,
  });
}

Amplify.configure(amplifyConfig);
