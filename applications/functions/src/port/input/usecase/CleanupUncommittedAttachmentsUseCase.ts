export type CleanupUncommittedAttachmentsCommand = {
  /** Current time: attachments older than the max age before it are cleaned. */
  now: Date;
};

export type CleanupUncommittedAttachmentsResult = {
  /** Uncommitted attachments older than the cutoff. */
  found: number;
  /** Objects deleted from the bucket. */
  deleted: number;
  /** Attachments with no object in the bucket. */
  missing: number;
  /** Attachments whose object could not be checked or deleted; kept for the next run. */
  failed: number;
  /** Attachments soft deleted (their object was deleted or missing). */
  softDeleted: number;
};

/**
 * Deletes the stored data of attachments that were uploaded but never
 * committed, and soft deletes them.
 */
export interface CleanupUncommittedAttachmentsUseCase {
  execute(
    command: CleanupUncommittedAttachmentsCommand,
  ): Promise<CleanupUncommittedAttachmentsResult>;
}
