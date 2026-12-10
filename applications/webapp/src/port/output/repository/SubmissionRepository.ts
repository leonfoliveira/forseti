import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { CreateSubmissionRequestDTO } from "@/port/dto/request/submission/CreateSubmissionRequestDTO";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

export interface SubmissionRepository {
  /**
   * Create a submission for a specific contest.
   *
   * @param contestId ID of the contest
   * @param request Submission creation request data
   * @returns The created submission
   */
  create(
    contestId: string,
    request: CreateSubmissionRequestDTO,
  ): Promise<SubmissionWithCodeResponseDTO>;

  /**
   * Update the answer of a submission for a specific contest.
   *
   * @param contestId ID of the contest
   * @param submissionId ID of the submission
   * @param answer New answer for the submission
   * @returns The updated submission with code
   */
  updateAnswer(
    contestId: string,
    submissionId: string,
    answer: SubmissionAnswer,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO>;

  /**
   * Resubmit a submission for a specific contest.
   *
   * @param contestId ID of the contest
   * @param submissionId ID of the submission
   * @returns The resubmitted submission with code
   */
  resubmit(
    contestId: string,
    submissionId: string,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO>;

  /**
   * Resubmit every submission of a contest matching all the given filters.
   *
   * @param contestId ID of the contest
   * @param request Optional member, problem and status filters
   * @returns The resubmitted submissions
   */
  resubmitAll(
    contestId: string,
    request: ResubmitSubmissionsRequestDTO,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]>;
}
