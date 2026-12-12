import type { QueryResultRow } from "pg";

/** The subset of a pg client the adapters use, so tests can fake it. */
export interface Queryable {
  query<R extends QueryResultRow>(
    text: string,
    values?: unknown[],
  ): Promise<{ rows: R[]; rowCount?: number | null }>;
}

/** A connection taken from a pool, which must be released. */
export interface PooledQueryable extends Queryable {
  /** Returns the connection to the pool; with an error, discards it. */
  release(error?: Error): void;
}

/** The subset of a pg pool that hands out connections, for transactions. */
export interface ConnectionPool {
  connect(): Promise<PooledQueryable>;
}
