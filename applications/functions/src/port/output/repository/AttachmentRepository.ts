export interface AttachmentRepository {
  /**
   * Returns up to `limit` IDs of attachments that are not deleted, were never
   * committed, and were last updated before `cutoff`, ordered by ID and after
   * `afterId` (keyset pagination).
   */
  findUncommittedIdsUpdatedBefore(
    cutoff: Date,
    afterId: string | null,
    limit: number,
  ): Promise<string[]>;

  /**
   * Soft deletes, in one audited revision, the attachments that are still
   * uncommitted and not deleted. Returns how many were deleted.
   */
  softDeleteUncommitted(ids: readonly string[], now: Date): Promise<number>;
}
