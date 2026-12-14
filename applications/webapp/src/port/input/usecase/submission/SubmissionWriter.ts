import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

export type CreateSubmissionInputDTO = {
  problemId: string;
  language: SubmissionLanguage;
  code: File;
};

export interface SubmissionWriter {
  /**
   * Create a submission for a contest.
   *
   * @param contestId ID of the contest
   * @param inputDTO Data for creating the submission
   * @return The created submission
   */
  create(
    contestId: string,
    inputDTO: CreateSubmissionInputDTO,
  ): Promise<SubmissionWithCodeResponseDTO>;

  /**
   * Update the answer for a submission.
   *
   * @param contestId ID of the contest
   * @param submissionId ID of the submission
   * @param answer The new answer for the submission
   * @param version Version of the submission the change was made from
   * @return The updated submission with code
   */
  updateAnswer(
    contestId: string,
    submissionId: string,
    answer: SubmissionAnswer,
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO>;

  /**
   * Resubmit a submission for re-evaluation.
   *
   * @param contestId ID of the contest
   * @param submissionId ID of the submission to resubmit
   * @param version Version of the submission the change was made from
   * @return The submission with code after resubmitting
   */
  resubmit(
    contestId: string,
    submissionId: string,
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO>;

  /**
   * Resubmit every submission of a contest matching all the given filters.
   *
   * @param contestId ID of the contest
   * @param filters Optional member, problem and status filters
   * @return The resubmitted submissions
   */
  resubmitAll(
    contestId: string,
    filters: ResubmitSubmissionsRequestDTO,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]>;
}
