import type { Context } from "aws-lambda";
import { Composition } from "@/config/composition";
import type { CleanupUncommittedAttachmentsResult } from "@/port/input/usecase/CleanupUncommittedAttachmentsUseCase";

/**
 * Deletes the data of attachments that were uploaded but never
 * committed by core, and soft deletes them. A failure is rethrown, so Lambda
 * logs it and reports the invocation as an error.
 */
export async function handler(
  _event: unknown,
  context: Context,
): Promise<CleanupUncommittedAttachmentsResult> {
  Composition.logger.setContext({
    function: "cleanupUncommittedAttachments",
    requestId: context.awsRequestId,
  });
  return Composition.cleanupUncommittedAttachmentsUseCase.execute({
    now: new Date(),
  });
}
