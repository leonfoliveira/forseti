import { restoreEnv, stubEnv } from "@/test/helpers";

jest.mock("@/adapter/postgres/PostgresPool", () => ({
  createPostgresPool: jest.fn(() => ({ query: jest.fn() })),
}));

type Modules = {
  Composition: (typeof import("@/config/composition"))["Composition"];
  createPostgresPool: jest.Mock;
  CleanupUncommittedAttachmentsService: (typeof import("@/application/service/CleanupUncommittedAttachmentsService"))["CleanupUncommittedAttachmentsService"];
  ExportContestService: (typeof import("@/application/service/ExportContestService"))["ExportContestService"];
  JsonLogger: (typeof import("@/adapter/logger/JsonLogger"))["JsonLogger"];
};

/**
 * Loads a fresh composition, so its lazy members start empty, with the
 * classes and mocks of the same module registry.
 */
function load(): Modules {
  let modules: Modules | undefined;
  jest.isolateModules(() => {
    modules = {
      Composition: jest.requireActual<typeof import("@/config/composition")>(
        "@/config/composition",
      ).Composition,
      createPostgresPool: jest.requireMock<{ createPostgresPool: jest.Mock }>(
        "@/adapter/postgres/PostgresPool",
      ).createPostgresPool,
      CleanupUncommittedAttachmentsService: jest.requireActual<
        typeof import("@/application/service/CleanupUncommittedAttachmentsService")
      >("@/application/service/CleanupUncommittedAttachmentsService")
        .CleanupUncommittedAttachmentsService,
      ExportContestService: jest.requireActual<
        typeof import("@/application/service/ExportContestService")
      >("@/application/service/ExportContestService").ExportContestService,
      JsonLogger: jest.requireActual<
        typeof import("@/adapter/logger/JsonLogger")
      >("@/adapter/logger/JsonLogger").JsonLogger,
    };
  });
  return modules as Modules;
}

describe("Composition", () => {
  beforeEach(() => {
    stubEnv("DB_HOST", "db.local");
    stubEnv("DB_NAME", "forseti");
    stubEnv("DB_USER", "forseti");
    stubEnv("DB_PASSWORD_SECRET_ARN", "arn:secret");
    stubEnv("ATTACHMENT_BUCKET_NAME", "core-bucket");
  });
  afterEach(() => restoreEnv());

  it("exposes a JSON logger", () => {
    const { Composition, JsonLogger } = load();

    expect(Composition.logger).toBeInstanceOf(JsonLogger);
  });

  it("creates nothing until a use case is accessed", () => {
    stubEnv("DB_HOST", undefined);

    const { createPostgresPool } = load();

    expect(createPostgresPool).not.toHaveBeenCalled();
  });

  it("creates the cleanup use case once, on the database pool", () => {
    const { Composition, createPostgresPool, CleanupUncommittedAttachmentsService } =
      load();

    const useCase = Composition.cleanupUncommittedAttachmentsUseCase;

    expect(useCase).toBeInstanceOf(CleanupUncommittedAttachmentsService);
    expect(Composition.cleanupUncommittedAttachmentsUseCase).toBe(useCase);
    expect(createPostgresPool).toHaveBeenCalledTimes(1);
    expect(createPostgresPool).toHaveBeenCalledWith(
      expect.objectContaining({ host: "db.local" }),
    );
  });

  it("fails to create the cleanup use case without the bucket name", () => {
    stubEnv("ATTACHMENT_BUCKET_NAME", "");
    const { Composition } = load();

    expect(() => Composition.cleanupUncommittedAttachmentsUseCase).toThrow(
      "ATTACHMENT_BUCKET_NAME",
    );
  });

  it("creates the export use case once, sharing the database pool", () => {
    const { Composition, createPostgresPool, ExportContestService } = load();

    const useCase = Composition.exportContestUseCase;

    expect(useCase).toBeInstanceOf(ExportContestService);
    expect(Composition.exportContestUseCase).toBe(useCase);
    void Composition.cleanupUncommittedAttachmentsUseCase;
    expect(createPostgresPool).toHaveBeenCalledTimes(1);
  });
});
