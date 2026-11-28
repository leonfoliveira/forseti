import { DateTimeUtil } from "@/app/_lib/util/DateTimeUtil";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";

/**
 * Utility class for handling leaderboard operations.
 */
export class LeaderboardUtil {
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
