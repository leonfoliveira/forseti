/* istanbul ignore file */

import { Composition } from "@/config/composition";
import { env } from "@/config/env";

let isInitialized = false;

// Resource timing events are emitted for every asset and dominate the log volume.
const DROPPED_EVENT_NAMES = new Set(["faro.performance.resource"]);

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
        name: env.faroServiceName,
        namespace: env.faroNamespace,
        environment: env.environment,
        version: env.version,
      },
      beforeSend: (item) =>
        item.type === "event" &&
        DROPPED_EVENT_NAMES.has((item.payload as { name?: string }).name ?? "")
          ? null
          : item,
      instrumentations: [
        ...getWebInstrumentations(),
        new tracing.TracingInstrumentation({
          resourceAttributes: {
            environment: env.environment,
          },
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
    Composition.logger.error("Faro initialization failed", error);
  }
}
