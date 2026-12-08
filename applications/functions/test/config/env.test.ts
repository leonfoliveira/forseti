import { env, optionalEnv, requireEnv } from "@/config/env";
import { restoreEnv, stubEnv } from "@/test/helpers";

describe("env", () => {
  afterEach(() => restoreEnv());

  it("returns a required variable", () => {
    stubEnv("SOME_VAR", "value");
    expect(requireEnv("SOME_VAR")).toBe("value");
  });

  it.each([undefined, ""])("fails when a required variable is %j", (value) => {
    stubEnv("SOME_VAR", value);
    expect(() => requireEnv("SOME_VAR")).toThrow(
      "Missing required environment variable SOME_VAR",
    );
  });

  it("returns an optional variable or its default", () => {
    stubEnv("SOME_VAR", "value");
    expect(optionalEnv("SOME_VAR", "default")).toBe("value");
    stubEnv("SOME_VAR", "");
    expect(optionalEnv("SOME_VAR", "default")).toBe("default");
    stubEnv("SOME_VAR", undefined);
    expect(optionalEnv("SOME_VAR", "default")).toBe("default");
  });

  it("reads the database configuration", () => {
    stubEnv("DB_HOST", "db.local");
    stubEnv("DB_PORT", undefined);
    stubEnv("DB_NAME", "forseti");
    stubEnv("DB_USER", "forseti");
    stubEnv("DB_PASSWORD_SECRET_ARN", "arn:secret");
    stubEnv("DB_SSL", undefined);

    expect(env.postgres).toEqual({
      host: "db.local",
      port: 5432,
      database: "forseti",
      user: "forseti",
      passwordSecretArn: "arn:secret",
      ssl: true,
    });

    stubEnv("DB_PORT", "6543");
    stubEnv("DB_SSL", "false");
    expect(env.postgres).toMatchObject({ port: 6543, ssl: false });
  });

  it("reads the S3 configuration", () => {
    stubEnv("AWS_S3_FORCE_PATH_STYLE", undefined);
    expect(env.s3).toEqual({ forcePathStyle: false });

    stubEnv("AWS_S3_FORCE_PATH_STYLE", "true");
    expect(env.s3).toEqual({ forcePathStyle: true });
  });

  it("reads the attachment bucket name when accessed", () => {
    stubEnv("ATTACHMENT_BUCKET_NAME", undefined);
    expect(() => env.attachmentBucketName).toThrow("ATTACHMENT_BUCKET_NAME");

    stubEnv("ATTACHMENT_BUCKET_NAME", "core-bucket");
    expect(env.attachmentBucketName).toBe("core-bucket");
  });
});
