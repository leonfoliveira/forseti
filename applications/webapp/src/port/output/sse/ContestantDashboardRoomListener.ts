import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";

/**
 * Handlers for each event streamed by the room, keyed by event name.
 */
export type ContestantDashboardRoomEvents = {
  LEADERBOARD_CELL_UPDATED: (
    leaderboardCell: LeaderboardCellResponseDTO,
  ) => void;
  FROZEN_LEADERBOARD_CELL_UPDATED: (
    leaderboardCell: LeaderboardCellResponseDTO,
  ) => void;
  SUBMISSION_CREATED: (submission: SubmissionResponseDTO) => void;
  SUBMISSION_UPDATED: (submission: SubmissionResponseDTO) => void;
  ANNOUNCEMENT_CREATED: (announcement: AnnouncementResponseDTO) => void;
  CLARIFICATION_PUBLISHED: (clarification: ClarificationResponseDTO) => void;
  CONTEST_UPDATED: (payload: ContestUpdatedPayloadDTO) => void;
  CONTEST_FROZEN: (contest: ContestResponseDTO) => void;
  CONTEST_PAUSED: (contest: ContestResponseDTO) => void;
  CONTEST_RESUMED: (contest: ContestResponseDTO) => void;
  CONTEST_UNFROZEN: (data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionResponseDTO[];
  }) => void;
};

export interface ContestantDashboardRoomListener {
  /**
   * Subscribes to the contestant dashboard room for the specified contest.
   *
   * @param contestId The ID of the contest to subscribe to.
   * @param listeners An object containing the event listeners.
   * @param onDisconnect An optional callback invoked when the connection is disconnected.
   * @param onReconnect An optional callback invoked when the connection is reestablished.
   * @returns A promise that resolves when the subscription is successful.
   */
  subscribe(
    contestId: string,
    listeners: ContestantDashboardRoomEvents,
    onDisconnect?: () => void,
    onReconnect?: () => void,
  ): Promise<void>;

  /**
   * Unsubscribes from the contestant dashboard room.
   *
   * @returns A promise that resolves when the unsubscription is successful.
   */
  unsubscribe(): Promise<void>;
}
