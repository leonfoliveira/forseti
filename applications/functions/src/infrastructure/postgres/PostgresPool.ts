import pg from "pg";
import type { PostgresConfig } from "@/infrastructure/postgres/PostgresConfig";
import { getSecretString } from "@/infrastructure/secretsmanager/SecretsManagerSecretReader";

/**
 * Creates a connection pool to the core database. It connects on the first
 * query and reads the password from Secrets Manager when it opens a
 * connection. Idle connections close after a few seconds, so none is left
 * open while the execution environment is frozen between invocations.
 */
export function createPostgresPool(config: PostgresConfig): pg.Pool {
  const pool = new pg.Pool({
    host: config.host,
    port: config.port,
    database: config.database,
    user: config.user,
    password: () => getSecretString(config.passwordSecretArn),
    // The server certificate is verified against NODE_EXTRA_CA_CERTS.
    ssl: config.ssl ? { rejectUnauthorized: true } : false,
    max: 2,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
    statement_timeout: 60_000,
    application_name: "forseti-functions",
  });
  // An idle connection closed by the server must not crash the process: the
  // pool discards it and opens another on the next query.
  pool.on("error", () => {});
  return pool;
}
