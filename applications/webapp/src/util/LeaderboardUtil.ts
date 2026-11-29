import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { DateTimeUtil } from "@/util/DateTimeUtil";

/**
 * Utility class for handling leaderboard operations.
 */
export class LeaderboardUtil {
  /**
   * Replaces a leaderboard cell and recalculates the ranks based on the new data.
   *
   * @param leaderboard The current leaderboard to be updated.
   * @param leaderboardCell The updated leaderboard cell containing the new data.
   * @returns The updated and sorted leaderboard.
   */
  public static merge(
    leaderboard: LeaderboardResponseDTO,
    leaderboardCell: LeaderboardCellResponseDTO,
  ): LeaderboardResponseDTO {
    const row = leaderboard.rows.find(
      (it) => it.memberId === leaderboardCell.memberId,
    );

    if (!row) {
      console.warn(
        `Received leaderboard cell for member ${leaderboardCell.memberId} which is not in the current leaderboard`,
      );
      return leaderboard;
    }

    const cell = row.cells.find(
      (it) => it.problemId === leaderboardCell.problemId,
    );

    if (!cell) {
      console.warn(
        `Received leaderboard cell for problem ${leaderboardCell.problemId} which is not in the current leaderboard`,
      );
      return leaderboard;
    }

    cell.isAccepted = leaderboardCell.isAccepted;
    cell.acceptedAt = leaderboardCell.acceptedAt;
    cell.wrongSubmissions = leaderboardCell.wrongSubmissions;
    cell.penalty = leaderboardCell.penalty;

    row.score = row.cells.filter((it) => it.isAccepted).length;
    row.penalty = row.cells.reduce((sum, it) => sum + (it.penalty || 0), 0);

    return LeaderboardUtil.toSorted(leaderboard);
  }

  /**
   * Sorts the leaderboard rows based on:
   * 1. score (descending)
   * 2. penalty (ascending)
   * 3. accepted times (most recent first)
   * 4. member name (alphabetical)
   *
   * @param leaderboard The leaderboard to sort.
   * @returns The sorted leaderboard.
   */
  static toSorted(leaderboard: LeaderboardResponseDTO): LeaderboardResponseDTO {
    return {
      ...leaderboard,
      rows: leaderboard.rows.sort((a, b) => {
        if (a.score !== b.score) {
          return b.score - a.score;
        }
        if (a.penalty !== b.penalty) {
          return a.penalty - b.penalty;
        }

        const aAcceptedTimes = a.cells
          .filter((it) => it.isAccepted)
          .toSorted((a, b) => a.acceptedAt!.localeCompare(b.acceptedAt!))
          .toReversed();
        const bAcceptedTimes = b.cells
          .filter((it) => it.isAccepted)
          .toSorted((a, b) => a.acceptedAt!.localeCompare(b.acceptedAt!))
          .toReversed();

        const minLength = Math.min(
          aAcceptedTimes.length,
          bAcceptedTimes.length,
        );
        for (let i = 0; i < minLength; i++) {
          const acceptedDiff = Math.floor(
            DateTimeUtil.diffMs(
              leaderboard.contestStartAt,
              aAcceptedTimes[i].acceptedAt!,
            ) /
              1000 /
              60,
          );
          const acceptedDiffB = Math.floor(
            DateTimeUtil.diffMs(
              leaderboard.contestStartAt,
              bAcceptedTimes[i].acceptedAt!,
            ) /
              1000 /
              60,
          );

          const cmp = acceptedDiff - acceptedDiffB;
          if (cmp !== 0) {
            return cmp;
          }
        }

        return a.memberName.localeCompare(b.memberName);
      }),
    };
  }
}
