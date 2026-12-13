import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { ServerClock } from "@/util/ServerClock";

export class ContestUtil {
  /**
   * Get the current status of a contest based on its start and end dates, the server clock and whether it is paused.
   * A paused contest stays paused even past its end date, until it is resumed.
   *
   * @param contest An object containing `startAt` and `endAt` date strings and an optional `pausedAt`.
   * @returns The current status of the contest as a `ContestStatus` enum value.
   */
  static getStatus<
    TContest extends { startAt: string; endAt: string; pausedAt?: string },
  >(contest: TContest): ContestStatus {
    // The server decides when the contest starts and ends, whatever the local clock says
    const now = ServerClock.date();
    const startAt = new Date(contest.startAt);
    const endAt = new Date(contest.endAt);

    if (now < startAt) {
      return ContestStatus.NOT_STARTED;
    } else if (ContestUtil.isPaused(contest)) {
      return ContestStatus.PAUSED;
    } else if (now >= startAt && now < endAt) {
      return ContestStatus.IN_PROGRESS;
    } else {
      return ContestStatus.ENDED;
    }
  }

  /**
   * Check if contest is currently frozen
   *
   * @param contest An object containing an optional frozenAt date string.
   * @returns Whether the contest is frozen or not.
   */
  static isFrozen<TContest extends { frozenAt?: string }>(
    contest: TContest,
  ): boolean {
    return !!contest.frozenAt;
  }

  /**
   * Check if contest is currently paused
   *
   * @param contest An object containing an optional pausedAt date string.
   * @returns Whether the contest is paused or not.
   */
  static isPaused<TContest extends { pausedAt?: string }>(
    contest: TContest,
  ): boolean {
    return !!contest.pausedAt;
  }
}
