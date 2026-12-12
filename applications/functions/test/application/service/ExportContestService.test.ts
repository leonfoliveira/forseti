import { Readable } from "node:stream";
import { YazlArchiveFactory } from "@/adapter/zip/YazlArchive";
import {
  DEFAULT_EXPORT_OPTIONS,
  ExportContestService,
} from "@/application/service/ExportContestService";
import type { AttachmentBucket } from "@/port/output/bucket/AttachmentBucket";
import type { ExportBucket } from "@/port/output/bucket/ExportBucket";
import type {
  ContestExportRepository,
  ContestSnapshot,
} from "@/port/output/repository/ContestExportRepository";
import { memoryLogger, readAll, readZip } from "@/test/helpers";

const contestId = "11111111-1111-1111-1111-111111111111";
const now = new Date("2026-12-12T10:20:30.456Z");

function snapshotOf(attachmentIds: string[]): ContestSnapshot {
  return {
    slug: "final",
    tables: [
      { name: "contest", rows: 1, json: `[{"id":"${contestId}"}]` },
      { name: "submission", rows: 0, json: "[]" },
    ],
    attachmentIds,
  };
}

function repositoryOf(snapshot: ContestSnapshot | null) {
  return {
    readSnapshot: jest.fn(async () => snapshot),
  } satisfies ContestExportRepository;
}

/** A bucket whose objects hold their own ID, except for `missing` ones. */
function attachmentBucketOf(missing: string[] = []) {
  return {
    deleteIfExists: jest.fn(),
    openIfExists: jest.fn(async (id: string) =>
      missing.includes(id)
        ? null
        : { body: Readable.from([Buffer.from(`content of ${id}`)]) },
    ),
  } satisfies AttachmentBucket;
}

/** A bucket that keeps what it uploads. */
function exportBucket() {
  const uploads = new Map<string, Promise<Buffer>>();
  const bucket = {
    upload: jest.fn(async (key: string, body: Readable) => {
      const data = readAll(body);
      uploads.set(key, data);
      await data;
      return { bucket: "core-bucket", key };
    }),
  } satisfies ExportBucket;
  return { bucket, uploads };
}

function serviceOf(
  repository: ContestExportRepository,
  attachmentBucket: AttachmentBucket,
  bucket: ExportBucket,
  options = DEFAULT_EXPORT_OPTIONS,
) {
  const { logger, entries } = memoryLogger();
  const service = new ExportContestService(
    repository,
    attachmentBucket,
    bucket,
    new YazlArchiveFactory(),
    logger,
    options,
  );
  return { service, entries };
}

describe("ExportContestService", () => {
  it("writes the entities, the attachments and a manifest to one zip", async () => {
    const { bucket, uploads } = exportBucket();
    const { service, entries } = serviceOf(
      repositoryOf(snapshotOf(["a", "b"])),
      attachmentBucketOf(),
      bucket,
    );

    const result = await service.execute({ contestId, now });

    const key = "exports/final-20261212T102030Z.zip";
    expect(result).toEqual({
      bucket: "core-bucket",
      key,
      rows: { contest: 1, submission: 0 },
      attachments: 2,
      missingAttachments: 0,
    });
    const zip = await readZip(await (uploads.get(key) as Promise<Buffer>));
    expect([...zip.keys()]).toEqual([
      "entities/contest.json",
      "entities/submission.json",
      "attachments/a",
      "attachments/b",
      "manifest.json",
    ]);
    expect(zip.get("entities/contest.json")?.toString()).toBe(
      `[{"id":"${contestId}"}]`,
    );
    expect(zip.get("attachments/b")?.toString()).toBe("content of b");
    expect(JSON.parse(zip.get("manifest.json")?.toString() ?? "")).toEqual({
      formatVersion: 1,
      contestId,
      slug: "final",
      exportedAt: "2026-12-12T10:20:30.456Z",
      rows: { contest: 1, submission: 0 },
      attachments: 2,
      missingAttachmentIds: [],
    });
    expect(entries.map(({ message }) => message)).toEqual([
      "Exporting contest",
      "Read contest snapshot",
      "Exported contest",
    ]);
    expect(entries.at(-1)).toMatchObject({ contestId, key, attachments: 2 });
  });

  it("skips and lists attachments whose object is missing", async () => {
    const { bucket, uploads } = exportBucket();
    const { service, entries } = serviceOf(
      repositoryOf(snapshotOf(["a", "b", "c"])),
      attachmentBucketOf(["b"]),
      bucket,
    );

    const result = await service.execute({ contestId, now });

    expect(result).toMatchObject({ attachments: 2, missingAttachments: 1 });
    const zip = await readZip(await (uploads.get(result.key) as Promise<Buffer>));
    expect(zip.has("attachments/b")).toBe(false);
    expect(JSON.parse(zip.get("manifest.json")?.toString() ?? "")).toMatchObject(
      { attachments: 2, missingAttachmentIds: ["b"] },
    );
    expect(entries).toContainEqual(
      expect.objectContaining({
        level: "warn",
        message: "Attachment object missing",
        attachmentId: "b",
      }),
    );
  });

  it("fails without uploading when the contest does not exist", async () => {
    const { bucket } = exportBucket();
    const { service } = serviceOf(
      repositoryOf(null),
      attachmentBucketOf(),
      bucket,
    );

    await expect(service.execute({ contestId, now })).rejects.toThrow(
      `Contest ${contestId} not found`,
    );
    expect(bucket.upload).not.toHaveBeenCalled();
  });

  it("aborts the upload and closes the objects opened ahead when an object cannot be read", async () => {
    const { bucket, uploads } = exportBucket();
    const opened: Readable[] = [];
    const attachmentBucket = {
      deleteIfExists: jest.fn(),
      openIfExists: jest.fn(async (id: string) => {
        if (id === "b") throw new Error("access denied");
        const body = Readable.from([Buffer.from(id)]);
        opened.push(body);
        return { body };
      }),
    } satisfies AttachmentBucket;
    const { service } = serviceOf(
      repositoryOf(snapshotOf(["a", "b", "c", "d"])),
      attachmentBucket,
      bucket,
      { prefetch: 3, progressEvery: 100 },
    );

    await expect(service.execute({ contestId, now })).rejects.toThrow(
      "access denied",
    );
    await expect(
      uploads.get("exports/final-20261212T102030Z.zip"),
    ).rejects.toThrow("access denied");
    await new Promise((resolve) => setImmediate(resolve));
    expect(opened.slice(1).every((body) => body.destroyed)).toBe(true);
  });

  it("stops when the upload fails", async () => {
    const bucket = {
      upload: jest.fn(async () => {
        throw new Error("upload denied");
      }),
    } satisfies ExportBucket;
    const { service } = serviceOf(
      repositoryOf(snapshotOf(["a", "b"])),
      attachmentBucketOf(),
      bucket,
    );

    await expect(service.execute({ contestId, now })).rejects.toThrow(
      "upload denied",
    );
  });

  it("opens only a few objects ahead of the one being written", async () => {
    const { bucket } = exportBucket();
    let releaseFirst: () => void = () => {};
    const attachmentBucket = attachmentBucketOf();
    const openIfExists = attachmentBucket.openIfExists.getMockImplementation()!;
    attachmentBucket.openIfExists.mockImplementation(async (id: string) => {
      if (id === "a") {
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      return openIfExists(id);
    });
    const { service } = serviceOf(
      repositoryOf(snapshotOf(["a", "b", "c", "d", "e"])),
      attachmentBucket,
      bucket,
      { prefetch: 2, progressEvery: 100 },
    );

    const exporting = service.execute({ contestId, now });
    await new Promise((resolve) => setImmediate(resolve));

    expect(attachmentBucket.openIfExists.mock.calls.map(([id]) => id)).toEqual(
      ["a", "b", "c"],
    );
    releaseFirst();
    await expect(exporting).resolves.toMatchObject({ attachments: 5 });
  });

  it("logs its progress", async () => {
    const { bucket } = exportBucket();
    const { service, entries } = serviceOf(
      repositoryOf(snapshotOf(["a", "b", "c", "d", "e"])),
      attachmentBucketOf(),
      bucket,
      { prefetch: 2, progressEvery: 2 },
    );

    await service.execute({ contestId, now });

    expect(
      entries
        .filter(({ message }) => message === "Exporting attachments")
        .map(({ done, total }) => [done, total]),
    ).toEqual([
      [2, 5],
      [4, 5],
    ]);
  });
});
