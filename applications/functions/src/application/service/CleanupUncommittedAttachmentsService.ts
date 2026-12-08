import { params } from "@/domain/params";
import type {
  CleanupUncommittedAttachmentsCommand,
  CleanupUncommittedAttachmentsResult,
  CleanupUncommittedAttachmentsUseCase,
} from "@/port/input/usecase/CleanupUncommittedAttachmentsUseCase";
import type { AttachmentBucket } from "@/port/output/bucket/AttachmentBucket";
import type { Logger } from "@/port/output/logger/Logger";
import type { AttachmentRepository } from "@/port/output/repository/AttachmentRepository";
import { mapSettled } from "@/util/ConcurrencyUtil";

export type CleanupUncommittedAttachmentsOptions = {
  pageSize: number;
  concurrency: number;
};

export const DEFAULT_CLEANUP_OPTIONS: CleanupUncommittedAttachmentsOptions = {
  pageSize: 500,
  concurrency: 10,
};

/**
 * Deletes from the bucket the objects of the attachments that were never
 * committed and were last updated before the max age, then soft deletes those
 * attachments, a page at a time. Failures of single objects are logged and
 * counted, but do not stop the cleanup; their attachments are kept, so the
 * next run retries them. A repository failure stops the cleanup.
 */
export class CleanupUncommittedAttachmentsService implements CleanupUncommittedAttachmentsUseCase {
  constructor(
    private readonly attachmentRepository: AttachmentRepository,
    private readonly attachmentBucket: AttachmentBucket,
    private readonly logger: Logger,
    private readonly options: CleanupUncommittedAttachmentsOptions = DEFAULT_CLEANUP_OPTIONS,
  ) {}

  async execute({
    now,
  }: CleanupUncommittedAttachmentsCommand): Promise<CleanupUncommittedAttachmentsResult> {
    const cutoff = new Date(
      now.getTime() - params.UNCOMMITTED_ATTACHMENT_MAX_AGE_MS,
    );
    const result: CleanupUncommittedAttachmentsResult = {
      found: 0,
      deleted: 0,
      missing: 0,
      failed: 0,
      softDeleted: 0,
    };
    this.logger.info("Cleaning up uncommitted attachments", {
      cutoff: cutoff.toISOString(),
    });

    let afterId: string | null = null;
    for (;;) {
      const ids =
        await this.attachmentRepository.findUncommittedIdsUpdatedBefore(
          cutoff,
          afterId,
          this.options.pageSize,
        );
      result.found += ids.length;

      const cleaned = await this.deleteObjects(ids, result);
      result.softDeleted +=
        await this.attachmentRepository.softDeleteUncommitted(cleaned, now);

      if (ids.length < this.options.pageSize) {
        this.logger.info("Cleaned up uncommitted attachments", { ...result });
        return result;
      }
      afterId = ids[ids.length - 1] as string;
    }
  }

  /** Deletes the objects of `ids`; returns the IDs that have no object left. */
  private async deleteObjects(
    ids: string[],
    result: CleanupUncommittedAttachmentsResult,
  ): Promise<string[]> {
    const outcomes = await mapSettled(ids, this.options.concurrency, (id) =>
      this.attachmentBucket.deleteIfExists(id),
    );
    const cleaned: string[] = [];
    outcomes.forEach((outcome, index) => {
      const id = ids[index] as string;
      if (outcome.status === "rejected") {
        result.failed++;
        this.logger.warn("Could not delete attachment", {
          attachmentId: id,
          error: outcome.reason,
        });
        return;
      }
      if (outcome.value) {
        result.deleted++;
      } else {
        result.missing++;
      }
      cleaned.push(id);
    });
    return cleaned;
  }
}
