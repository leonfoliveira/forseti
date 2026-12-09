import type { QueryResultRow } from "pg";

/** The subset of a pg client the adapters use, so tests can fake it. */
export interface Queryable {
  query<R extends QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: R[]; rowCount?: number | null }>;
}
