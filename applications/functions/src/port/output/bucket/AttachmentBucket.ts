import type { Readable } from "node:stream";

/** The content of an attachment's object. */
export type AttachmentObject = {
  body: Readable;
  /** Size in bytes, when the bucket reports it. */
  size?: number;
};

export interface AttachmentBucket {
  /** Deletes the attachment's object. Returns false when it does not exist. */
  deleteIfExists(attachmentId: string): Promise<boolean>;

  /** Opens the attachment's object. Returns null when it does not exist. */
  openIfExists(attachmentId: string): Promise<AttachmentObject | null>;
}
