export const env = {
  environment: import.meta.env.VITE_ENV || "development",
  version: import.meta.env.VITE_VERSION || "latest",
  logLevel: import.meta.env.VITE_LOG_LEVEL || "debug",
  apiUrl: import.meta.env.VITE_API_URL || "http://localhost:8080",
  webappUrl: import.meta.env.VITE_WEBAPP_URL || "http://localhost:5173",
  rum: {
    appMonitorId: import.meta.env.VITE_RUM_APP_MONITOR_ID,
    identityPoolId: import.meta.env.VITE_RUM_IDENTITY_POOL_ID,
    region: import.meta.env.VITE_RUM_REGION,
  },
};
