import { S3Client } from "@aws-sdk/client-s3";

let client: S3Client | undefined;

/** Returns an S3 client shared by the invocations of an execution environment. */
export function getS3Client(): S3Client {
  client ??= new S3Client({});
  return client;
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
