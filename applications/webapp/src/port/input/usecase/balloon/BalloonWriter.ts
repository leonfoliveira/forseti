import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";

export interface BalloonWriter {
  /**
   * Marks a balloon as delivered, which takes it out of the queue.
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
