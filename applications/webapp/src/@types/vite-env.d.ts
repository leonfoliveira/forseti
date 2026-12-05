/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENV: string;
  readonly VITE_VERSION: string;
  readonly VITE_API_URL: string;
  readonly VITE_FARO_URL: string | undefined;
  readonly VITE_FARO_SERVICE_NAME: string;
  readonly VITE_FARO_NAMESPACE: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
