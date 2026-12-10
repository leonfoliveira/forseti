/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENV: string;
  readonly VITE_VERSION: string;
  readonly VITE_API_URL: string;
  readonly VITE_WEBAPP_URL: string;
  readonly VITE_RUM_APP_MONITOR_ID: string | undefined;
  readonly VITE_RUM_IDENTITY_POOL_ID: string | undefined;
  readonly VITE_RUM_REGION: string | undefined;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
