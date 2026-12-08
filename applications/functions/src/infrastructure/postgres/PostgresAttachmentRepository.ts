import type { Queryable } from "@/infrastructure/postgres/Queryable";
import type { AttachmentRepository } from "@/port/output/repository/AttachmentRepository";
import { toUtcTimestamp } from "@/util/DateTimeUtil";

/** Hibernate Envers revision type of a modification. */
const REVTYPE_MOD = 1;

export class PostgresAttachmentRepository implements AttachmentRepository {
  constructor(private readonly db: Queryable) {}

  async findUncommittedIdsUpdatedBefore(
    cutoff: Date,
    afterId: string | null,
    limit: number,
  ): Promise<string[]> {
    const { rows } = await this.db.query<{ id: string }>(
      `select id
         from attachment
        where is_commited = false
          and deleted_at is null
          and updated_at < $1::timestamp
          and ($2::uuid is null or id > $2::uuid)
        order by id
        limit $3`,
      [toUtcTimestamp(cutoff), afterId, limit],
    );
    return rows.map((row) => row.id);
  }

  /**
   * Soft deletes the attachments and records them as one Hibernate Envers
   * revision, the way core would, in a single atomic statement (see the root
   * member insert in core's V3 migration):
   *
   * - the update sets `deleted_at` and `updated_at` and increments `version`
   *   (the JPA `@Version`), so a concurrent core update of the same attachment
   *   fails instead of undoing the deletion; it skips attachments committed or
   *   deleted since they were read;
   * - a `revinfo` row is inserted, only if an attachment was updated, with a
   *   revision number from `revinfo_seq` and no member, IP or trace;
   * - each updated attachment gets an `attachment_aud` modification row with
   *   `deleted_at_mod` set.
   */
  async softDeleteUncommitted(
    ids: readonly string[],
    now: Date,
  ): Promise<number> {
    if (ids.length === 0) {
      return 0;
    }
    const { rowCount } = await this.db.query(
      `with updated_attachment as (
         update attachment
            set deleted_at = $1::timestamp,
                updated_at = $1::timestamp,
                version = version + 1
          where id = any($2::uuid[])
            and is_commited = false
            and deleted_at is null
         returning id, created_at, updated_at, deleted_at, version, contest_id,
                   member_id, filename, content_type, context, is_commited
       ),
       inserted_revinfo as (
         insert into revinfo (rev, "timestamp")
         select nextval('revinfo_seq'), $1::timestamp
          where exists (select 1 from updated_attachment)
         returning rev
       )
       insert into attachment_aud (rev, revtype, id, created_at, updated_at,
                                   deleted_at, deleted_at_mod, version, contest_id,
                                   member_id, filename, content_type, context,
                                   is_commited, is_commited_mod)
       select ir.rev, $3, ua.id, ua.created_at, ua.updated_at,
              ua.deleted_at, true, ua.version, ua.contest_id,
              ua.member_id, ua.filename, ua.content_type, ua.context,
              ua.is_commited, false
         from updated_attachment ua
        cross join inserted_revinfo ir`,
      [toUtcTimestamp(now), ids, REVTYPE_MOD],
    );
    return rowCount ?? 0;
  }
}
