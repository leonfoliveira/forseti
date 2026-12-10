import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";

export type ResubmitSubmissionsRequestDTO = {
  memberId?: string | null;
  problemId?: string | null;
  status?: SubmissionStatus | null;
};
