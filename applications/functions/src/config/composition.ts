import { CleanupUncommittedAttachmentsService } from "@/application/service/CleanupUncommittedAttachmentsService";
import { ExportContestService } from "@/application/service/ExportContestService";
import { env } from "@/config/env";
import { JsonLogger } from "@/adapter/logger/JsonLogger";
import { PostgresAttachmentRepository } from "@/adapter/postgres/PostgresAttachmentRepository";
import { PostgresContestExportRepository } from "@/adapter/postgres/PostgresContestExportRepository";
import { createPostgresPool } from "@/adapter/postgres/PostgresPool";
import { S3AttachmentBucket } from "@/adapter/s3/S3AttachmentBucket";
import { createS3Client } from "@/adapter/s3/S3Client";
import { S3ExportBucket } from "@/adapter/s3/S3ExportBucket";
import { YazlArchiveFactory } from "@/adapter/zip/YazlArchive";
import type { CleanupUncommittedAttachmentsUseCase } from "@/port/input/usecase/CleanupUncommittedAttachmentsUseCase";
import type { ExportContestUseCase } from "@/port/input/usecase/ExportContestUseCase";
import type { Logger } from "@/port/output/logger/Logger";
import { lazy } from "@/util/LazyUtil";

const logger = new JsonLogger();

// Clients
const postgresPool = lazy(() => createPostgresPool(env.postgres));
const s3Client = lazy(() => createS3Client(env.s3));

// Repositories
const attachmentRepository = lazy(
  () => new PostgresAttachmentRepository(postgresPool()),
);
const contestExportRepository = lazy(
  () => new PostgresContestExportRepository(postgresPool()),
);
const attachmentBucket = lazy(
  () => new S3AttachmentBucket(s3Client(), env.attachmentBucketName),
);
// Exports are written to the core bucket, under params.EXPORT_PREFIX.
const exportBucket = lazy(
  () => new S3ExportBucket(s3Client(), env.attachmentBucketName),
);

// Services
const cleanupUncommittedAttachmentsService = lazy(
  () =>
    new CleanupUncommittedAttachmentsService(
      attachmentRepository(),
      attachmentBucket(),
      logger,
    ),
);
const exportContestService = lazy(
  () =>
    new ExportContestService(
      contestExportRepository(),
      attachmentBucket(),
      exportBucket(),
      new YazlArchiveFactory(),
      logger,
    ),
);

const Composition: {
  readonly logger: Logger;
  readonly cleanupUncommittedAttachmentsUseCase: CleanupUncommittedAttachmentsUseCase;
  readonly exportContestUseCase: ExportContestUseCase;
} = {
  logger,
  get cleanupUncommittedAttachmentsUseCase() {
    return cleanupUncommittedAttachmentsService();
  },
  get exportContestUseCase() {
    return exportContestService();
  },
};

export { Composition };
