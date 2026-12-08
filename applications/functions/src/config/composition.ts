import { CleanupUncommittedAttachmentsService } from "@/application/service/CleanupUncommittedAttachmentsService";
import { env } from "@/config/env";
import { JsonLogger } from "@/infrastructure/logger/JsonLogger";
import { PostgresAttachmentRepository } from "@/infrastructure/postgres/PostgresAttachmentRepository";
import { createPostgresPool } from "@/infrastructure/postgres/PostgresPool";
import { S3AttachmentBucket } from "@/infrastructure/s3/S3AttachmentBucket";
import { createS3Client } from "@/infrastructure/s3/S3Client";
import type { CleanupUncommittedAttachmentsUseCase } from "@/port/input/usecase/CleanupUncommittedAttachmentsUseCase";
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
const attachmentBucket = lazy(
  () => new S3AttachmentBucket(s3Client(), env.attachmentBucketName),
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

const Composition: {
  readonly logger: Logger;
  readonly cleanupUncommittedAttachmentsUseCase: CleanupUncommittedAttachmentsUseCase;
} = {
  logger,
  get cleanupUncommittedAttachmentsUseCase() {
    return cleanupUncommittedAttachmentsService();
  },
};

export { Composition };
