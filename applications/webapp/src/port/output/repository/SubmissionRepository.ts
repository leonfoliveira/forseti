import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { CreateSubmissionRequestDTO } from "@/port/dto/request/submission/CreateSubmissionRequestDTO";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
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
   * @param version Version of the submission the change was made from
   * @returns The updated submission with code
   */
  updateAnswer(
    contestId: string,
    submissionId: string,
    answer: SubmissionAnswer,
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO>;

  /**
   * Resubmit a submission for a specific contest.
   *
   * @param contestId ID of the contest
   * @param submissionId ID of the submission
   * @param version Version of the submission the change was made from
   * @returns The resubmitted submission with code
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
   * @param request Optional member, problem and status filters
   * @returns The resubmitted submissions
   */
  resubmitAll(
    contestId: string,
    request: ResubmitSubmissionsRequestDTO,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]>;

  /**
   * Lists the submissions of a contest as every viewer sees them (frozen for contestants and spectators), newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  list(contestId: string, before?: string): Promise<SubmissionResponseDTO[]>;

  /**
   * Lists the submissions of the current contestant, with code, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  listMine(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeResponseDTO[]>;

  /**
   * Lists the submissions of a contest with code, for staff, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  listWithCode(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeResponseDTO[]>;

  /**
   * Lists the submissions of a contest with code and executions, for the jury, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  listFull(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]>;
}
