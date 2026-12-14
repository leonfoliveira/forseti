import { CleanupUncommittedAttachmentsService } from "@/application/service/CleanupUncommittedAttachmentsService";
import type { AttachmentBucket } from "@/port/output/bucket/AttachmentBucket";
import type { AttachmentRepository } from "@/port/output/repository/AttachmentRepository";
import { memoryLogger } from "@/test/helpers";

const now = new Date("2026-12-08T01:00:00Z");

/** A repository serving `ids` (already sorted) in pages. */
function repositoryOf(ids: string[]) {
  return {
    findUncommittedIdsUpdatedBefore: jest.fn(
      async (_cutoff: Date, afterId: string | null, limit: number) =>
        ids.filter((id) => afterId === null || id > afterId).slice(0, limit),
    ),
    softDeleteUncommitted: jest.fn(
      async (deleted: readonly string[]) => deleted.length,
    ),
  } satisfies AttachmentRepository;
}

function bucketOf(deleteIfExists: (id: string) => Promise<boolean>) {
  return {
    deleteIfExists: jest.fn(deleteIfExists),
    openIfExists: jest.fn(),
  } satisfies AttachmentBucket;
}

describe("CleanupUncommittedAttachmentsService", () => {
  it("deletes the objects of uncommitted attachments older than an hour and soft deletes them", async () => {
    const repository = repositoryOf(["a", "b"]);
    const bucket = bucketOf(async () => true);
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucket,
      memoryLogger().logger,
    );

    const result = await service.execute({ now });

    expect(result).toEqual({
      found: 2,
      deleted: 2,
      missing: 0,
      failed: 0,
      softDeleted: 2,
    });
    // Twice the one-hour commit window, so a commit in progress at its end is never deleted
    expect(repository.findUncommittedIdsUpdatedBefore).toHaveBeenCalledWith(
      new Date("2026-12-07T23:00:00Z"),
      null,
      500,
    );
    expect(bucket.deleteIfExists.mock.calls).toEqual([["a"], ["b"]]);
    expect(repository.softDeleteUncommitted).toHaveBeenCalledWith(
      ["a", "b"],
      now,
    );
  });

  it("reads every page", async () => {
    const repository = repositoryOf(["a", "b", "c", "d", "e"]);
    const bucket = bucketOf(async () => true);
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucket,
      memoryLogger().logger,
      { pageSize: 2, concurrency: 1 },
    );

    const result = await service.execute({ now });

    expect(result.found).toBe(5);
    expect(result.softDeleted).toBe(5);
    expect(
      repository.findUncommittedIdsUpdatedBefore.mock.calls.map(
        (call) => call[1],
      ),
    ).toEqual([null, "b", "d"]);
    expect(bucket.deleteIfExists.mock.calls.flat()).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
    expect(
      repository.softDeleteUncommitted.mock.calls.map((call) => call[0]),
    ).toEqual([["a", "b"], ["c", "d"], ["e"]]);
  });

  it("stops after a full last page with an empty one", async () => {
    const repository = repositoryOf(["a", "b"]);
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucketOf(async () => true),
      memoryLogger().logger,
      { pageSize: 2, concurrency: 10 },
    );

    const result = await service.execute({ now });

    expect(result).toEqual({
      found: 2,
      deleted: 2,
      missing: 0,
      failed: 0,
      softDeleted: 2,
    });
    expect(repository.findUncommittedIdsUpdatedBefore).toHaveBeenCalledTimes(2);
  });

  it("soft deletes missing objects and keeps attachments whose object failed", async () => {
    const repository = repositoryOf(["deleted", "failed", "missing"]);
    const bucket = bucketOf(async (id) => {
      if (id === "failed") throw new Error("access denied");
      return id === "deleted";
    });
    const { logger, entries } = memoryLogger();
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucket,
      logger,
    );

    const result = await service.execute({ now });

    expect(result).toEqual({
      found: 3,
      deleted: 1,
      missing: 1,
      failed: 1,
      softDeleted: 2,
    });
    expect(repository.softDeleteUncommitted).toHaveBeenCalledWith(
      ["deleted", "missing"],
      now,
    );
    expect(entries).toContainEqual(
      expect.objectContaining({
        level: "info",
        message: "Cleaned up uncommitted attachments",
        found: 3,
        failed: 1,
        softDeleted: 2,
      }),
    );
    expect(entries).toContainEqual(
      expect.objectContaining({
        level: "warn",
        message: "Could not delete attachment",
        attachmentId: "failed",
        error: expect.objectContaining({ message: "access denied" }),
      }),
    );
  });

  it("counts only the attachments the repository soft deleted", async () => {
    const repository = repositoryOf(["a", "b"]);
    repository.softDeleteUncommitted.mockResolvedValue(1);
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucketOf(async () => true),
      memoryLogger().logger,
    );

    const result = await service.execute({ now });

    expect(result.softDeleted).toBe(1);
  });

  it("fails when the attachments cannot be read", async () => {
    const repository = {
      findUncommittedIdsUpdatedBefore: jest
        .fn()
        .mockRejectedValue(new Error("connection refused")),
      softDeleteUncommitted: jest.fn(),
    };
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucketOf(async () => true),
      memoryLogger().logger,
    );

    await expect(service.execute({ now })).rejects.toThrow(
      "connection refused",
    );
  });

  it("fails when the attachments cannot be soft deleted", async () => {
    const repository = repositoryOf(["a"]);
    repository.softDeleteUncommitted.mockRejectedValue(new Error("deadlock"));
    const service = new CleanupUncommittedAttachmentsService(
      repository,
      bucketOf(async () => true),
      memoryLogger().logger,
    );

    await expect(service.execute({ now })).rejects.toThrow("deadlock");
  });
});
