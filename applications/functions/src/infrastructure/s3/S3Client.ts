import { S3Client } from "@aws-sdk/client-s3";
import type { S3Config } from "@/infrastructure/s3/S3Config";

/**
 * Creates an S3 client. The endpoint, region and credentials come from the
 * standard AWS variables (AWS_ENDPOINT_URL in development).
 */
export function createS3Client(config: S3Config): S3Client {
  return new S3Client({ forcePathStyle: config.forcePathStyle });
}

/** Whether an S3 error means the object (or bucket) does not exist. */
export function isS3NotFound(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const { name, $metadata } = error as {
    name?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    name === "NotFound" ||
    name === "NoSuchKey" ||
    $metadata?.httpStatusCode === 404
  );
}
