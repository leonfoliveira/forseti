import { Readable } from "node:stream";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { S3AttachmentBucket } from "@/adapter/s3/S3AttachmentBucket";
import { readAll } from "@/test/helpers";

const s3 = mockClient(S3Client);
const target = { Bucket: "core-bucket", Key: "attachments/id-1" };

function s3Error(name: string, httpStatusCode: number): S3ServiceException {
  return new S3ServiceException({
    name,
    $fault: "client",
    $metadata: { httpStatusCode },
  });
}

describe("S3AttachmentBucket", () => {
  const bucket = new S3AttachmentBucket(new S3Client({}), "core-bucket");

  beforeEach(() => s3.reset());

  it("deletes an existing object", async () => {
    s3.on(HeadObjectCommand).resolves({});
    s3.on(DeleteObjectCommand).resolves({});

    expect(await bucket.deleteIfExists("id-1")).toBe(true);

    expect(s3.commandCalls(HeadObjectCommand)[0]?.args[0].input).toEqual(target);
    expect(s3.commandCalls(DeleteObjectCommand)[0]?.args[0].input).toEqual(
      target,
    );
  });

  it("skips a missing object", async () => {
    s3.on(HeadObjectCommand).rejects(s3Error("NotFound", 404));

    expect(await bucket.deleteIfExists("id-1")).toBe(false);

    expect(s3.commandCalls(DeleteObjectCommand)).toHaveLength(0);
  });

  it("fails when the object cannot be checked", async () => {
    s3.on(HeadObjectCommand).rejects(s3Error("Forbidden", 403));

    await expect(bucket.deleteIfExists("id-1")).rejects.toThrow();
    expect(s3.commandCalls(DeleteObjectCommand)).toHaveLength(0);
  });

  it("fails when the object cannot be deleted", async () => {
    s3.on(HeadObjectCommand).resolves({});
    s3.on(DeleteObjectCommand).rejects(s3Error("AccessDenied", 403));

    await expect(bucket.deleteIfExists("id-1")).rejects.toThrow();
  });

  it("opens an existing object", async () => {
    s3.on(GetObjectCommand).resolves({
      // The SDK mixes helpers into the Node.js stream; the adapter only reads it.
      Body: Readable.from([Buffer.from("code")]) as never,
      ContentLength: 4,
    });

    const object = await bucket.openIfExists("id-1");

    expect(object?.size).toBe(4);
    expect((await readAll(object!.body)).toString()).toBe("code");
    expect(s3.commandCalls(GetObjectCommand)[0]?.args[0].input).toEqual(target);
  });

  it("opens nothing for a missing object", async () => {
    s3.on(GetObjectCommand).rejects(s3Error("NoSuchKey", 404));

    expect(await bucket.openIfExists("id-1")).toBeNull();
  });

  it("fails when the object cannot be read", async () => {
    s3.on(GetObjectCommand).rejects(s3Error("AccessDenied", 403));

    await expect(bucket.openIfExists("id-1")).rejects.toThrow();
  });

  it("fails when the object has no body", async () => {
    s3.on(GetObjectCommand).resolves({});

    await expect(bucket.openIfExists("id-1")).rejects.toThrow(
      "Attachment id-1 has no body",
    );
  });
});
