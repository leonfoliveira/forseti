/* istanbul ignore file */

import { Composition } from "@/config/composition";
import { env } from "@/config/env";

let isInitialized = false;

/**
 * Initializes Amazon CloudWatch RUM. The SDK is loaded lazily to keep it out of the main bundle.
 *
 * Requests to the API carry an `X-Amzn-Trace-Id` header, so the X-Ray traces of the browser
 * and of Core are joined.
 */
export async function initializeRum(): Promise<void> {
  if (
    typeof window === "undefined" ||
    isInitialized ||
    !env.rum.appMonitorId ||
    !env.rum.identityPoolId ||
    !env.rum.region
  ) {
    return;
  }

  isInitialized = true;
  try {
    const { AwsRum } = await import("aws-rum-web");

    const awsRum = new AwsRum(
      env.rum.appMonitorId,
      env.version,
      env.rum.region,
      {
        identityPoolId: env.rum.identityPoolId,
        endpoint: `https://dataplane.rum.${env.rum.region}.amazonaws.com`,
        sessionSampleRate: 1,
        allowCookies: true,
        enableXRay: true,
        telemetries: [
          "errors",
          "performance",
          [
            "http",
            {
              addXRayTraceIdHeader: [
                new RegExp(
                  `^${env.apiUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
                ),
              ],
            },
          ],
        ],
      },
    );
    awsRum.addSessionAttributes({ environment: env.environment });
  } catch (error) {
    isInitialized = false;
    Composition.logger.error("CloudWatch RUM initialization failed", error);
  }
}
