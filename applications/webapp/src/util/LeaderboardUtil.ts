import { MemberType } from "@/domain/enumerate/MemberType";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { LeaderboardRowResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardRowResponseDTO";
import { Logger } from "@/port/output/logger/Logger";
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
   * @param logger Logger used to report cells that do not match the leaderboard.
   * @returns The updated and sorted leaderboard.
   */
  public static merge(
    leaderboard: LeaderboardResponseDTO,
    leaderboardCell: LeaderboardCellResponseDTO,
    logger: Logger,
  ): LeaderboardResponseDTO {
    const row = leaderboard.rows.find(
      (it) => it.memberId === leaderboardCell.memberId,
    );

    if (!row) {
      logger.warn(
        `Received leaderboard cell for member ${leaderboardCell.memberId} which is not in the current leaderboard`,
      );
      return leaderboard;
    }

    const cell = row.cells.find(
      (it) => it.problemId === leaderboardCell.problemId,
    );

    if (!cell) {
      logger.warn(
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
    row.latestAcceptedMinute = LeaderboardUtil.calculateLatestAcceptedMinute(
      leaderboard.contestStartAt,
      row.cells,
    );

    return LeaderboardUtil.toSorted(leaderboard);
  }

  /**
   * Calculates the minute, since the contest start, of the latest accepted cell.
   *
   * @param contestStartAt The contest start time.
   * @param cells The cells of a leaderboard row.
   * @returns The latest accepted minute, or undefined if there is no accepted cell.
   */
  private static calculateLatestAcceptedMinute(
    contestStartAt: string,
    cells: LeaderboardCellResponseDTO[],
  ): number | undefined {
    const acceptedMinutes = cells
      .filter((it) => it.acceptedAt)
      .map((it) =>
        Math.trunc(
          DateTimeUtil.diffMs(contestStartAt, it.acceptedAt!) / 1000 / 60,
        ),
      );
    return acceptedMinutes.length > 0
      ? Math.max(...acceptedMinutes)
      : undefined;
  }

  /**
   * Sorts the leaderboard rows following the same criteria as the backend LeaderboardBuilder
   * and updates their ranks:
   * 1. score (descending)
   * 2. penalty (ascending)
   * 3. latest accepted minute (ascending)
   * 4. member name (ascending)
   * 5. member id (ascending)
   *
   * Rows tied on the first three criteria share the same rank, and the following rank skips
   * the tied positions (e.g. 1, 2, 2, 4). `overallRank` considers all rows, while `rank`
   * considers only official contestants and is undefined for the others.
   *
   * @param leaderboard The leaderboard to sort.
   * @returns The sorted leaderboard.
   */
  static toSorted(leaderboard: LeaderboardResponseDTO): LeaderboardResponseDTO {
    const compareStrings = (a: string, b: string) =>
      a < b ? -1 : a > b ? 1 : 0;

    const comparePerformance = (
      a: LeaderboardRowResponseDTO,
      b: LeaderboardRowResponseDTO,
    ) => {
      if (a.score !== b.score) {
        return b.score - a.score;
      }
      if (a.penalty !== b.penalty) {
        return a.penalty - b.penalty;
      }

      // Rows without accepted cells come before any row with accepted ones
      const aLatestAccepted = a.latestAcceptedMinute ?? -Infinity;
      const bLatestAccepted = b.latestAcceptedMinute ?? -Infinity;
      if (aLatestAccepted !== bLatestAccepted) {
        return aLatestAccepted < bLatestAccepted ? -1 : 1;
      }

      return 0;
    };

    const sortedRows = [...leaderboard.rows].sort(
      (a, b) =>
        comparePerformance(a, b) ||
        compareStrings(a.memberName, b.memberName) ||
        compareStrings(a.memberId, b.memberId),
    );

    const buildRanks = (rows: LeaderboardRowResponseDTO[]) => {
      const ranks: number[] = [];
      rows.forEach((row, index) => {
        const isTied =
          index > 0 && comparePerformance(rows[index - 1], row) === 0;
        ranks.push(isTied ? ranks[index - 1] : index + 1);
      });
      return ranks;
    };

    const overallRanks = buildRanks(sortedRows);
    const contestants = sortedRows.filter(
      (row) => row.memberType === MemberType.CONTESTANT,
    );
    const contestantRanks = new Map(
      buildRanks(contestants).map((rank, index) => [
        contestants[index].memberId,
        rank,
      ]),
    );

    return {
      ...leaderboard,
      rows: sortedRows.map((row, index) => ({
        ...row,
        overallRank: overallRanks[index],
        rank: contestantRanks.get(row.memberId),
      })),
    };
  }
}
