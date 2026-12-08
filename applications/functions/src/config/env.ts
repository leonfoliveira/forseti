import type { PostgresConfig } from "@/infrastructure/postgres/PostgresConfig";
import type { S3Config } from "@/infrastructure/s3/S3Config";

/**
 * Reads a required environment variable, failing the invocation early with a
 * clear message when the function is misconfigured.
 */
export function requireEnv(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === "") {
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

/**
 * Reads an optional environment variable, returning a default value if it is
 * not set or empty.
 */
export function optionalEnv(name: string, defaultValue: string): string {
  const value = process.env[name];
  return value === undefined || value === "" ? defaultValue : value;
}

/**
 * Environment of the functions. Values are read when accessed, so a function
 * only needs the variables of the adapters it uses.
 */
export const env = {
  /**
   * Core database: DB_HOST, DB_PORT (default 5432), DB_NAME, DB_USER,
   * DB_PASSWORD_SECRET_ARN and DB_SSL (default true).
   */
  get postgres(): PostgresConfig {
    return {
      host: requireEnv("DB_HOST"),
      port: Number(optionalEnv("DB_PORT", "5432")),
      database: requireEnv("DB_NAME"),
      user: requireEnv("DB_USER"),
      passwordSecretArn: requireEnv("DB_PASSWORD_SECRET_ARN"),
      ssl: optionalEnv("DB_SSL", "true") === "true",
    };
  },

  /** S3: AWS_S3_FORCE_PATH_STYLE (default false; true for Floci). */
  get s3(): S3Config {
    return {
      forcePathStyle: optionalEnv("AWS_S3_FORCE_PATH_STYLE", "false") === "true",
    };
  },

  /** ATTACHMENT_BUCKET_NAME: the core bucket. */
  get attachmentBucketName(): string {
    return requireEnv("ATTACHMENT_BUCKET_NAME");
  },
};
