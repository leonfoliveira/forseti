import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";

export interface BalloonRepository {
  /**
   * Lists the balloons of a contest, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  list(contestId: string, before?: string): Promise<BalloonResponseDTO[]>;

  /**
   * Marks a balloon as delivered.
   *
   * @param contestId ID of the contest
   * @param balloonId ID of the balloon
   * @param version Version of the balloon the action was taken from
   * @returns The delivered balloon
   */
  deliver(
    contestId: string,
    balloonId: string,
    version: number,
  ): Promise<BalloonResponseDTO>;
}
