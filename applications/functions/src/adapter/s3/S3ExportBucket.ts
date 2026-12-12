import type { Readable } from "node:stream";
import type { S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import type {
  ExportBucket,
  ExportLocation,
} from "@/port/output/bucket/ExportBucket";

/**
 * Part size of the multipart upload: 10,000 parts of 16 MiB allow exports of
 * up to 160 GiB.
 */
const PART_SIZE_BYTES = 16 * 1024 * 1024;
/** Parts uploaded at once, each buffered in memory. */
const QUEUE_SIZE = 4;

export class S3ExportBucket implements ExportBucket {
  constructor(
    private readonly client: S3Client,
    private readonly bucketName: string,
  ) {}

  /**
   * Streams `body` with a multipart upload, which is aborted (leaving no
   * object) when a part or `body` fails.
   */
  async upload(key: string, body: Readable): Promise<ExportLocation> {
    await new Upload({
      client: this.client,
      params: {
        Bucket: this.bucketName,
        Key: key,
        Body: body,
        ContentType: "application/zip",
      },
      partSize: PART_SIZE_BYTES,
      queueSize: QUEUE_SIZE,
      leavePartsOnError: false,
    }).done();
    return { bucket: this.bucketName, key };
  }
}
