import { PostgresAttachmentRepository } from "@/infrastructure/postgres/PostgresAttachmentRepository";

describe("PostgresAttachmentRepository", () => {
  it("queries a page of uncommitted, not deleted attachments updated before the cutoff", async () => {
    const db = {
      query: jest.fn().mockResolvedValue({ rows: [{ id: "a" }, { id: "b" }] }),
    };
    const repository = new PostgresAttachmentRepository(db);

    const ids = await repository.findUncommittedIdsUpdatedBefore(
      new Date("2026-12-08T00:00:00Z"),
      "z",
      100,
    );

    expect(ids).toEqual(["a", "b"]);
    const [sql, values] = db.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toMatch(/is_commited = false/);
    expect(sql).toMatch(/deleted_at is null/);
    expect(sql).toMatch(/updated_at < \$1::timestamp/);
    expect(sql).toMatch(/id > \$2::uuid/);
    expect(sql).toMatch(/order by id\s+limit \$3/);
    expect(values).toEqual(["2026-12-08T00:00:00.000", "z", 100]);
  });

  it("soft deletes still uncommitted attachments in one audited revision", async () => {
    const db = { query: jest.fn().mockResolvedValue({ rows: [], rowCount: 2 }) };
    const repository = new PostgresAttachmentRepository(db);

    const count = await repository.softDeleteUncommitted(
      ["a", "b", "c"],
      new Date("2026-12-08T01:00:00Z"),
    );

    expect(count).toBe(2);
    expect(db.query).toHaveBeenCalledTimes(1);
    const [sql, values] = db.query.mock.calls[0] as [string, unknown[]];
    expect(sql).toMatch(/set deleted_at = \$1::timestamp/);
    expect(sql).toMatch(/updated_at = \$1::timestamp/);
    expect(sql).toMatch(/version = version \+ 1/);
    expect(sql).toMatch(/id = any\(\$2::uuid\[\]\)/);
    expect(sql).toMatch(/is_commited = false\s+and deleted_at is null/);
    expect(sql).toMatch(/insert into revinfo \(rev, "timestamp"\)/);
    expect(sql).toMatch(/nextval\('revinfo_seq'\)/);
    expect(sql).toMatch(/where exists \(select 1 from updated_attachment\)/);
    expect(sql).toMatch(/insert into attachment_aud/);
    expect(values).toEqual(["2026-12-08T01:00:00.000", ["a", "b", "c"], 1]);
  });

  it("treats a missing row count as none deleted", async () => {
    const db = {
      query: jest.fn().mockResolvedValue({ rows: [], rowCount: null }),
    };
    const repository = new PostgresAttachmentRepository(db);

    expect(await repository.softDeleteUncommitted(["a"], new Date())).toBe(0);
  });

  it("does not query to soft delete nothing", async () => {
    const db = { query: jest.fn() };
    const repository = new PostgresAttachmentRepository(db);

    expect(await repository.softDeleteUncommitted([], new Date())).toBe(0);
    expect(db.query).not.toHaveBeenCalled();
  });
});
