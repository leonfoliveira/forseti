export const env = {
  environment: import.meta.env.VITE_ENV || "development",
  version: import.meta.env.VITE_VERSION || "latest",
  logLevel: import.meta.env.VITE_LOG_LEVEL || "debug",
  apiUrl: import.meta.env.VITE_API_URL || "http://localhost:8080",
  faroUrl: import.meta.env.VITE_FARO_URL,
  faroServiceName: import.meta.env.VITE_FARO_SERVICE_NAME || "webapp",
  faroNamespace: import.meta.env.VITE_FARO_NAMESPACE || "forseti",
};
