/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_REGION: string;
  readonly VITE_APP_IDENTITY_POOL_ID: string;
  readonly VITE_APP_USER_POOL_ID: string;
  readonly VITE_APP_USER_POOL_CLIENT_ID: string;
  readonly VITE_APP_AGENT_CORE_RUNTIME_ARN: string;
  readonly VITE_APP_FILE_BUCKET_NAME: string;
  readonly VITE_APP_DOCUMENTS_TABLE_NAME: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
