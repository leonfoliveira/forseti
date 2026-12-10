import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";

export type SubmissionResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  problemId: string;
  memberId: string;
  language: SubmissionLanguage;
  status: SubmissionStatus;
  answer?: SubmissionAnswer;
  version: number;
};
