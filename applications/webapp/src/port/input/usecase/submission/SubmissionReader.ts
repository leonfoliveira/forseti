import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

export interface SubmissionReader {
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
