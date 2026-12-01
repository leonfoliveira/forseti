/* istanbul ignore file */

import { env } from "@/config/env";

let isInitialized = false;

/**
 * Initializes Grafana Faro. The SDK is loaded lazily to keep it out of the main bundle.
 */
export async function initializeFaro(): Promise<void> {
  if (typeof window === "undefined" || isInitialized || !env.faroUrl) {
    return;
  }

  isInitialized = true;
  try {
    const [{ initializeFaro: initialize, getWebInstrumentations }, tracing] =
      await Promise.all([
        import("@grafana/faro-web-sdk"),
        import("@grafana/faro-web-tracing"),
      ]);

    initialize({
      url: env.faroUrl,
      app: {
        name: "forseti-webapp",
        version: env.version,
        namespace: "forseti",
      },
      instrumentations: [
        ...getWebInstrumentations(),
        new tracing.TracingInstrumentation({
          instrumentationOptions: {
            propagateTraceHeaderCorsUrls: [
              new RegExp(
                `^${env.apiUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
              ),
            ],
          },
        }),
      ],
    });
  } catch (error) {
    isInitialized = false;
    if (process.env.NODE_ENV !== "production") {
      console.error("Faro initialization failed", error);
    }
  }
}
