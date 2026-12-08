import { S3Client } from "@aws-sdk/client-s3";
import { createS3Client, isS3NotFound } from "@/infrastructure/s3/S3Client";

describe("S3Client", () => {
  it.each([true, false])(
    "creates a client with forcePathStyle %s",
    async (forcePathStyle) => {
      const client = createS3Client({ forcePathStyle });

      expect(client).toBeInstanceOf(S3Client);
      expect(client.config.forcePathStyle).toBe(forcePathStyle);
    },
  );

  it.each([
    [{ name: "NotFound" }, true],
    [{ name: "NoSuchKey" }, true],
    [{ name: "Unknown", $metadata: { httpStatusCode: 404 } }, true],
    [{ name: "AccessDenied", $metadata: { httpStatusCode: 403 } }, false],
    [{}, false],
    [new Error("network"), false],
    [null, false],
    ["NotFound", false],
  ])("isS3NotFound(%j) is %s", (error, expected) => {
    expect(isS3NotFound(error)).toBe(expected);
  });
});
