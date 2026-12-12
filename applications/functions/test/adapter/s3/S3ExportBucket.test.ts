import { Readable } from "node:stream";
import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { S3ExportBucket } from "@/adapter/s3/S3ExportBucket";

const s3 = mockClient(S3Client);

describe("S3ExportBucket", () => {
  // A single-part upload reads the region to build the object location.
  const bucket = new S3ExportBucket(
    new S3Client({ region: "us-east-1" }),
    "core-bucket",
  );

  beforeEach(() => s3.reset());

  it("uploads a small body as one object", async () => {
    s3.on(PutObjectCommand).resolves({});

    await expect(
      bucket.upload("exports/a.zip", Readable.from([Buffer.from("zip")])),
    ).resolves.toEqual({ bucket: "core-bucket", key: "exports/a.zip" });

    const input = s3.commandCalls(PutObjectCommand)[0]?.args[0].input;
    expect(input).toMatchObject({
      Bucket: "core-bucket",
      Key: "exports/a.zip",
      ContentType: "application/zip",
    });
  });

  it("uploads a large body in parts", async () => {
    s3.on(CreateMultipartUploadCommand).resolves({ UploadId: "upload-1" });
    s3.on(UploadPartCommand).resolves({ ETag: "etag" });
    s3.on(CompleteMultipartUploadCommand).resolves({});
    const body = Readable.from(
      Array.from({ length: 17 }, () => Buffer.alloc(1024 * 1024)),
    );

    await bucket.upload("exports/a.zip", body);

    expect(s3.commandCalls(UploadPartCommand)).toHaveLength(2);
    expect(s3.commandCalls(CompleteMultipartUploadCommand)).toHaveLength(1);
  });

  it("aborts the upload when the body fails", async () => {
    s3.on(CreateMultipartUploadCommand).resolves({ UploadId: "upload-1" });
    s3.on(UploadPartCommand).resolves({ ETag: "etag" });
    s3.on(AbortMultipartUploadCommand).resolves({});
    let sent = 0;
    const body = new Readable({
      read() {
        if (sent++ < 17) {
          this.push(Buffer.alloc(1024 * 1024));
        } else {
          this.destroy(new Error("archive failed"));
        }
      },
    });

    await expect(bucket.upload("exports/a.zip", body)).rejects.toThrow(
      "archive failed",
    );
    expect(s3.commandCalls(CompleteMultipartUploadCommand)).toHaveLength(0);
  });
});
