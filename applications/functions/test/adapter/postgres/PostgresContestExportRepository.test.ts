import {
  EXPORTED_TABLES,
  PostgresContestExportRepository,
} from "@/adapter/postgres/PostgresContestExportRepository";

const contestId = "11111111-1111-1111-1111-111111111111";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- rows of any shape
type Result = { rows: any[] };

/** A pool whose connection answers each query with `answer(sql)`. */
function poolOf(answer: (sql: string) => Result) {
  const client = {
    query: jest.fn<Promise<Result>, [string, unknown[]?]>(async (sql) =>
      answer(sql),
    ),
    release: jest.fn(),
  };
  return { pool: { connect: jest.fn(async () => client) }, client };
}

function sqlOf(client: { query: jest.Mock }): string[] {
  return client.query.mock.calls.map(([sql]) => sql as string);
}

describe("PostgresContestExportRepository", () => {
  it("reads every table and the committed attachments in one read-only snapshot", async () => {
    const { pool, client } = poolOf((sql) => {
      if (sql.startsWith("select slug")) return { rows: [{ slug: "final" }] };
      if (sql.includes("json_agg"))
        return { rows: [{ rows: 1, json: '[{"id":1}]' }] };
      if (sql.includes("is_commited = true"))
        return { rows: [{ id: "a" }, { id: "b" }] };
      return { rows: [] };
    });

    const snapshot = await new PostgresContestExportRepository(
      pool,
    ).readSnapshot(contestId);

    expect(snapshot?.slug).toBe("final");
    expect(snapshot?.attachmentIds).toEqual(["a", "b"]);
    expect(snapshot?.tables.map(({ name }) => name)).toEqual([
      "revinfo",
      "contest",
      "contest_aud",
      "member",
      "member_aud",
      "attachment",
      "attachment_aud",
      "problem",
      "problem_aud",
      "submission",
      "submission_aud",
      "frozen_submission",
      "execution",
      "execution_aud",
      "announcement",
      "announcement_aud",
      "clarification",
      "clarification_aud",
      "print_request",
      "print_request_aud",
    ]);
    expect(snapshot?.tables[0]).toEqual({
      name: "revinfo",
      rows: 1,
      json: '[{"id":1}]',
    });

    const sql = sqlOf(client);
    expect(sql[0]).toBe("begin isolation level repeatable read read only");
    expect(sql.at(-1)).toBe("commit");
    expect(sql.at(-2)).toMatch(
      /contest_id = \$1\s+and is_commited = true\s+and deleted_at is null\s+order by id/,
    );
    for (const [, values] of client.query.mock.calls.slice(1, -1)) {
      expect(values).toEqual([contestId]);
    }
    expect(client.release).toHaveBeenCalledWith();
  });

  it("orders rows by ID, audit rows by revision and ID, and revisions by number", async () => {
    const { pool, client } = poolOf((sql) =>
      sql.startsWith("select slug")
        ? { rows: [{ slug: "final" }] }
        : { rows: [{ rows: 0, json: "[]" }] },
    );

    await new PostgresContestExportRepository(pool).readSnapshot(contestId);

    const sql = sqlOf(client);
    const of = (table: string) =>
      sql.find((text) => text.includes(`(select * from ${table} where`)) as string;
    expect(of("revinfo")).toMatch(/json_agg\(t order by t\.rev\)/);
    expect(of("submission")).toMatch(/json_agg\(t order by t\.id\)/);
    expect(of("submission_aud")).toMatch(
      /json_agg\(t order by t\.rev, t\.id\)/,
    );
  });

  it("scopes each table to the contest", () => {
    const where = Object.fromEntries(
      EXPORTED_TABLES.map(({ name, where }) => [name, where]),
    );

    expect(where.contest).toBe("id = $1");
    expect(where.problem).toBe("contest_id = $1");
    expect(where.execution).toMatch(
      /submission_id in \(select id from submission where contest_id = \$1\)/,
    );
    // Only the contest's own members, not root.
    expect(where.member).toBe("contest_id = $1");
    expect(where.member_aud).toBe("contest_id = $1");
    // Revisions of every exported audit table.
    expect(where.revinfo).toMatch(/select rev from submission_aud/);
    expect(where.revinfo).toMatch(
      /select rev from member_aud where contest_id = \$1/,
    );
  });

  it("returns null and ends the transaction when the contest does not exist", async () => {
    const { pool, client } = poolOf(() => ({ rows: [] }));

    await expect(
      new PostgresContestExportRepository(pool).readSnapshot(contestId),
    ).resolves.toBeNull();

    expect(sqlOf(client)).toEqual([
      "begin isolation level repeatable read read only",
      "select slug from contest where id = $1",
      "commit",
    ]);
    expect(client.release).toHaveBeenCalledWith();
  });

  it("rolls back and discards the connection when a query fails", async () => {
    const failure = new Error("statement timeout");
    const { pool, client } = poolOf((sql) => {
      if (sql.includes("json_agg")) throw failure;
      return { rows: [{ slug: "final" }] };
    });

    await expect(
      new PostgresContestExportRepository(pool).readSnapshot(contestId),
    ).rejects.toThrow("statement timeout");

    expect(sqlOf(client).at(-1)).toBe("rollback");
    expect(client.release).toHaveBeenCalledWith(failure);
  });

  it("discards the connection even when the rollback fails", async () => {
    const { pool, client } = poolOf((sql) => {
      if (sql === "rollback") throw new Error("connection lost");
      throw "not an error";
    });

    await expect(
      new PostgresContestExportRepository(pool).readSnapshot(contestId),
    ).rejects.toBe("not an error");

    expect(client.release).toHaveBeenCalledWith(new Error("not an error"));
  });
});
