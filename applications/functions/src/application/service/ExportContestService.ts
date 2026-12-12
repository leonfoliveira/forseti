import { params } from "@/domain/params";
import type {
  ExportContestCommand,
  ExportContestResult,
  ExportContestUseCase,
} from "@/port/input/usecase/ExportContestUseCase";
import type { Archive, ArchiveFactory } from "@/port/output/archive/Archive";
import type {
  AttachmentBucket,
  AttachmentObject,
} from "@/port/output/bucket/AttachmentBucket";
import type { ExportBucket } from "@/port/output/bucket/ExportBucket";
import type { Logger } from "@/port/output/logger/Logger";
import type { ContestExportRepository } from "@/port/output/repository/ContestExportRepository";

export type ExportContestOptions = {
  /** Attachment objects requested ahead of the one being written. */
  prefetch: number;
  /** Attachments written between progress logs. */
  progressEvery: number;
};

export const DEFAULT_EXPORT_OPTIONS: ExportContestOptions = {
  prefetch: 16,
  progressEvery: 500,
};

type Opened =
  | { ok: true; value: AttachmentObject | null }
  | { ok: false; error: unknown };

/** `2026-12-12T10:20:30.123Z` as `20261212T102030Z`. */
function compactTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
}

/**
 * Streams a contest export to the bucket as a zip with:
 *
 * - `entities/<table>.json`: the rows of every table of the contest;
 * - `attachments/<id>`: the object of every committed, not deleted attachment;
 * - `manifest.json`: what was exported, written last.
 *
 * Attachment objects are requested a few ahead and written in order, so
 * memory and open connections stay bounded. A missing object is logged and
 * listed in the manifest; any other failure aborts the upload, leaving no
 * export, and fails the run.
 */
export class ExportContestService implements ExportContestUseCase {
  constructor(
    private readonly contestExportRepository: ContestExportRepository,
    private readonly attachmentBucket: AttachmentBucket,
    private readonly exportBucket: ExportBucket,
    private readonly archiveFactory: ArchiveFactory,
    private readonly logger: Logger,
    private readonly options: ExportContestOptions = DEFAULT_EXPORT_OPTIONS,
  ) {}

  async execute({
    contestId,
    now,
  }: ExportContestCommand): Promise<ExportContestResult> {
    this.logger.info("Exporting contest", { contestId });
    const snapshot = await this.contestExportRepository.readSnapshot(contestId);
    if (snapshot === null) {
      throw new Error(`Contest ${contestId} not found`);
    }
    const rows = Object.fromEntries(
      snapshot.tables.map(({ name, rows }) => [name, rows]),
    );
    this.logger.info("Read contest snapshot", {
      contestId,
      rows,
      attachments: snapshot.attachmentIds.length,
    });

    const key = `${params.EXPORT_PREFIX}${snapshot.slug}-${compactTimestamp(now)}.zip`;
    const archive = this.archiveFactory.create(now);
    const uploading = this.exportBucket.upload(key, archive.output);
    // Rejects when the upload fails, to stop waiting for entries it will never read.
    const uploadFailed = new Promise<never>((_, reject) => {
      uploading.catch(reject);
    });
    uploadFailed.catch(() => {});

    let missing: string[];
    try {
      for (const { name, json } of snapshot.tables) {
        archive.addBuffer(`entities/${name}.json`, Buffer.from(json));
      }
      missing = await this.addAttachments(
        archive,
        snapshot.attachmentIds,
        uploadFailed,
      );
      const manifest = {
        formatVersion: params.EXPORT_FORMAT_VERSION,
        contestId,
        slug: snapshot.slug,
        exportedAt: now.toISOString(),
        rows,
        attachments: snapshot.attachmentIds.length - missing.length,
        missingAttachmentIds: missing,
      };
      archive.addBuffer(
        "manifest.json",
        Buffer.from(JSON.stringify(manifest, null, 2)),
      );
      archive.end();
    } catch (error) {
      archive.abort(error instanceof Error ? error : new Error(String(error)));
      await uploading.catch(() => {});
      throw error;
    }

    const location = await uploading;
    const result: ExportContestResult = {
      ...location,
      rows,
      attachments: snapshot.attachmentIds.length - missing.length,
      missingAttachments: missing.length,
    };
    this.logger.info("Exported contest", { contestId, ...result });
    return result;
  }

  /** Adds the attachments in order; returns the IDs whose object is missing. */
  private async addAttachments(
    archive: Archive,
    ids: readonly string[],
    uploadFailed: Promise<never>,
  ): Promise<string[]> {
    const open = (id: string): Promise<Opened> =>
      this.attachmentBucket.openIfExists(id).then(
        (value) => ({ ok: true, value }),
        (error: unknown) => ({ ok: false, error }),
      );
    const queue = ids.slice(0, this.options.prefetch).map(open);
    const missing: string[] = [];
    try {
      for (let index = 0; index < ids.length; index++) {
        const id = ids[index] as string;
        const ahead = ids[index + this.options.prefetch];
        if (ahead !== undefined) {
          queue.push(open(ahead));
        }
        const opened = await Promise.race([
          queue.shift() as Promise<Opened>,
          uploadFailed,
        ]);
        if (!opened.ok) {
          throw opened.error;
        }
        if (opened.value === null) {
          missing.push(id);
          this.logger.warn("Attachment object missing", { attachmentId: id });
        } else {
          await Promise.race([
            archive.addStream(
              `attachments/${id}`,
              opened.value.body,
              opened.value.size,
            ),
            uploadFailed,
          ]);
        }
        if ((index + 1) % this.options.progressEvery === 0) {
          this.logger.info("Exporting attachments", {
            done: index + 1,
            total: ids.length,
          });
        }
      }
      return missing;
    } finally {
      // Close the objects requested ahead of a failure.
      for (const pending of queue) {
        void pending.then((opened) => {
          if (opened.ok) opened.value?.body.destroy();
        });
      }
    }
  }
}
