import type {
  ConnectionPool,
  Queryable,
} from "@/adapter/postgres/Queryable";
import type {
  ContestExportRepository,
  ContestSnapshot,
  ExportedTable,
} from "@/port/output/repository/ContestExportRepository";

/** Table name and the condition, on the contest ID `$1`, of its exported rows. */
type TableFilter = { name: string; where: string };

const IN_CONTEST = "contest_id = $1";
const OF_CONTEST_SUBMISSIONS =
  "submission_id in (select id from submission where contest_id = $1)";

/**
 * Every table of the contest and its audit table, in the order of their foreign
 * keys. Only the contest's own members are exported: rows that reference a
 * member from outside the contest (such as root answering a clarification) keep
 * the reference without the member.
 */
const CONTEST_TABLES: TableFilter[] = [
  { name: "contest", where: "id = $1" },
  { name: "contest_aud", where: "id = $1" },
  { name: "member", where: IN_CONTEST },
  { name: "member_aud", where: IN_CONTEST },
  { name: "attachment", where: IN_CONTEST },
  { name: "attachment_aud", where: IN_CONTEST },
  { name: "problem", where: IN_CONTEST },
  { name: "problem_aud", where: IN_CONTEST },
  { name: "submission", where: IN_CONTEST },
  { name: "submission_aud", where: IN_CONTEST },
  { name: "frozen_submission", where: IN_CONTEST },
  { name: "execution", where: OF_CONTEST_SUBMISSIONS },
  { name: "execution_aud", where: OF_CONTEST_SUBMISSIONS },
  { name: "announcement", where: IN_CONTEST },
  { name: "announcement_aud", where: IN_CONTEST },
  { name: "clarification", where: IN_CONTEST },
  { name: "clarification_aud", where: IN_CONTEST },
  { name: "print_request", where: IN_CONTEST },
  { name: "print_request_aud", where: IN_CONTEST },
];

/** Revisions of the exported audit rows. */
const REVINFO: TableFilter = {
  name: "revinfo",
  where: `rev in (${CONTEST_TABLES.filter(({ name }) => name.endsWith("_aud"))
    .map(({ name, where }) => `select rev from ${name} where ${where}`)
    .join("\n union ")})`,
};

/** Exported tables, revisions first, as audit rows reference them. */
export const EXPORTED_TABLES: TableFilter[] = [REVINFO, ...CONTEST_TABLES];

function orderOf(name: string): string {
  if (name === "revinfo") return "t.rev";
  return name.endsWith("_aud") ? "t.rev, t.id" : "t.id";
}

/**
 * Reads a contest in one read-only, repeatable read transaction, so every
 * table comes from the same snapshot. Postgres renders the rows as JSON:
 * timestamps stay as stored (UTC, with no zone), and the text is written to
 * the export without being parsed.
 */
export class PostgresContestExportRepository implements ContestExportRepository {
  constructor(private readonly pool: ConnectionPool) {}

  async readSnapshot(contestId: string): Promise<ContestSnapshot | null> {
    const client = await this.pool.connect();
    try {
      await client.query("begin isolation level repeatable read read only");
      const snapshot = await this.read(client, contestId);
      await client.query("commit");
      client.release();
      return snapshot;
    } catch (error) {
      await client.query("rollback").catch(() => {});
      client.release(error instanceof Error ? error : new Error(String(error)));
      throw error;
    }
  }

  private async read(
    db: Queryable,
    contestId: string,
  ): Promise<ContestSnapshot | null> {
    const { rows: contests } = await db.query<{ slug: string }>(
      "select slug from contest where id = $1",
      [contestId],
    );
    const contest = contests[0];
    if (contest === undefined) {
      return null;
    }

    const tables: ExportedTable[] = [];
    for (const { name, where } of EXPORTED_TABLES) {
      const { rows } = await db.query<{ rows: number; json: string }>(
        `select count(*)::int as rows,
                coalesce(json_agg(t order by ${orderOf(name)}), '[]'::json)::text as json
           from (select * from ${name} where ${where}) t`,
        [contestId],
      );
      const row = rows[0] as { rows: number; json: string };
      tables.push({ name, rows: row.rows, json: row.json });
    }

    const { rows: attachments } = await db.query<{ id: string }>(
      `select id
         from attachment
        where contest_id = $1
          and is_commited = true
          and deleted_at is null
        order by id`,
      [contestId],
    );

    return {
      slug: contest.slug,
      tables,
      attachmentIds: attachments.map(({ id }) => id),
    };
  }
}
