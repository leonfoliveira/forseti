import type { Context } from "aws-lambda";
import { Composition } from "@/config/composition";
import type { ExportContestResult } from "@/port/input/usecase/ExportContestUseCase";

export type ExportContestEvent = { contestId?: unknown };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Exports a contest to a zip in the core bucket. It is invoked by hand with
 * `{"contestId": "<uuid>"}` and returns where the export was written. A
 * failure is rethrown, so Lambda logs it and reports the invocation as an
 * error.
 */
export async function handler(
  event: ExportContestEvent | null,
  context: Context,
): Promise<ExportContestResult> {
  Composition.logger.setContext({
    function: "exportContest",
    requestId: context.awsRequestId,
  });
  const contestId = event?.contestId;
  if (typeof contestId !== "string" || !UUID.test(contestId)) {
    throw new Error('Expected an event like {"contestId": "<uuid>"}');
  }
  return Composition.exportContestUseCase.execute({
    contestId: contestId.toLowerCase(),
    now: new Date(),
  });
}
