export interface AttachmentBucket {
  /** Deletes the attachment's object. Returns false when it does not exist. */
  deleteIfExists(attachmentId: string): Promise<boolean>;
}
