import { S3Client } from "@aws-sdk/client-s3";
import { getS3Client, isS3NotFound } from "@/infrastructure/s3/S3Client";

describe("S3Client", () => {
  it("shares one client", () => {
    expect(getS3Client()).toBeInstanceOf(S3Client);
    expect(getS3Client()).toBe(getS3Client());
  });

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
