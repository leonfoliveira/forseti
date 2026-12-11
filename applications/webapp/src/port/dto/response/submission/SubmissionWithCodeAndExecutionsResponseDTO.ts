import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { ExecutionResponseDTO } from "@/port/dto/response/execution/ExecutionResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";

export type SubmissionWithCodeAndExecutionsResponseDTO =
  SubmissionResponseDTO & {
    /**
     * The autojudge verdict waiting for a judge to confirm it. The submission stays JUDGING until then.
     */
    recommendedAnswer?: SubmissionAnswer;
    code: AttachmentResponseDTO;
    executions: ExecutionResponseDTO[];
  };
