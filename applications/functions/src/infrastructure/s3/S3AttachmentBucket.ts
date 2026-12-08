import {
  DeleteObjectCommand,
  HeadObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { isS3NotFound } from "@/infrastructure/s3/S3Client";
import type { AttachmentBucket } from "@/port/output/bucket/AttachmentBucket";

/** Same prefix as AttachmentS3Bucket.PREFIX in core. */
export const ATTACHMENT_PREFIX = "attachments/";

export class S3AttachmentBucket implements AttachmentBucket {
  constructor(
    private readonly client: S3Client,
    private readonly bucketName: string,
  ) {}

  async deleteIfExists(attachmentId: string): Promise<boolean> {
    const target = {
      Bucket: this.bucketName,
      Key: `${ATTACHMENT_PREFIX}${attachmentId}`,
    };
    try {
      await this.client.send(new HeadObjectCommand(target));
    } catch (error) {
      if (isS3NotFound(error)) {
        return false;
      }
      throw error;
    }
    await this.client.send(new DeleteObjectCommand(target));
    return true;
  }
}
