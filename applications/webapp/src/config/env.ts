export const env = {
  version: import.meta.env.VITE_VERSION || "latest",
  apiUrl: import.meta.env.VITE_API_URL || "http://localhost:8080",
  faroUrl: import.meta.env.VITE_FARO_URL,
};
