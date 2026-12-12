import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";

export interface ClarificationReader {
  /**
   * Lists the clarifications of a contest the current viewer can see, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  list(contestId: string, before?: string): Promise<ClarificationResponseDTO[]>;
}
