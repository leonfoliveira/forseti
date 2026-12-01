/* istanbul ignore file */

import type { AwsRum, AwsRumConfig } from "aws-rum-web";

import { env } from "@/config/env";

let rum: AwsRum | undefined;
let isInitializing = false;

/**
 * Initializes CloudWatch RUM. The SDK is loaded lazily to keep it out of the main bundle.
 */
export async function initializeCloudWatchRum(): Promise<void> {
  if (typeof window === "undefined" || rum || isInitializing) {
    return;
  }

  if (!env.cloudWatchRumAppId || !env.cloudWatchRumRegion) {
    return;
  }

  const config: AwsRumConfig = {
    allowCookies: true,
    endpoint: `https://dataplane.rum.${env.cloudWatchRumRegion}.amazonaws.com`,
    sessionSampleRate: 1,
    telemetries: [
      "errors",
      "performance",
      [
        "http",
        {
          addXRayTraceIdHeader: true,
        },
      ],
    ],
    enableXRay: true,
    enableW3CTraceId: true,
  };

  isInitializing = true;
  try {
    const { AwsRum } = await import("aws-rum-web");
    rum = new AwsRum(
      env.cloudWatchRumAppId,
      env.version,
      env.cloudWatchRumRegion,
      config,
    );
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.error("CloudWatch RUM initialization failed", error);
    }
  } finally {
    isInitializing = false;
  }
}
