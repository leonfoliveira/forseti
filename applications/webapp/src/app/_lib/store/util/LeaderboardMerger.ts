import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { LeaderboardUtil } from "@/util/LeaderboardUtil";

export class LeaderboardMerger {
  /**
   * Replaces a leaderboard cell and recalculates the ranks based on the new data.
   *
   * @param leaderboard The current leaderboard to be updated.
   * @param leaderboardPartial The partial leaderboard data containing the updated cell.
   * @returns The updated and sorted leaderboard.
   */
  public static merge(
    leaderboard: LeaderboardResponseDTO,
    leaderboardPartial: LeaderboardCellResponseDTO,
  ): LeaderboardResponseDTO {
    const row = leaderboard.rows.find(
      (it) => it.memberId === leaderboardPartial.memberId,
    );

    if (!row) {
      console.warn(
        `Received leaderboard update for member ${leaderboardPartial.memberId} which is not in the current leaderboard`,
      );
      return leaderboard;
    }

    const cell = row.cells.find(
      (it) => it.problemId === leaderboardPartial.problemId,
    );

    if (!cell) {
      console.warn(
        `Received leaderboard update for problem ${leaderboardPartial.problemId} which is not in the current leaderboard`,
      );
      return leaderboard;
    }

    cell.isAccepted = leaderboardPartial.isAccepted;
    cell.acceptedAt = leaderboardPartial.acceptedAt;
    cell.wrongSubmissions = leaderboardPartial.wrongSubmissions;
    cell.penalty = leaderboardPartial.penalty;

    row.score = row.cells.filter((it) => it.isAccepted).length;
    row.penalty = row.cells.reduce((sum, it) => sum + (it.penalty || 0), 0);

    return LeaderboardUtil.toSorted(leaderboard);
  }
}
