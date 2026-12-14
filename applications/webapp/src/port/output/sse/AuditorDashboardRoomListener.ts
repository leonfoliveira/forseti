import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
/**
 * Handlers for each event streamed by the room, keyed by event name.
 */
export type AuditorDashboardRoomEvents = {
  LEADERBOARD_CELL_UPDATED: (
    leaderboardCell: LeaderboardCellResponseDTO,
  ) => void;
  FROZEN_LEADERBOARD_CELL_UPDATED: (
    leaderboardCell: LeaderboardCellResponseDTO,
  ) => void;
  SUBMISSION_CREATED: (
    submission: SubmissionWithCodeAndExecutionsResponseDTO,
  ) => void;
  SUBMISSION_UPDATED: (
    submission: SubmissionWithCodeAndExecutionsResponseDTO,
  ) => void;
  ANNOUNCEMENT_CREATED: (announcement: AnnouncementResponseDTO) => void;
  CLARIFICATION_CREATED: (clarification: ClarificationResponseDTO) => void;
  CLARIFICATION_ANSWERED: (clarification: ClarificationResponseDTO) => void;
  CLARIFICATION_PUBLISHED: (clarification: ClarificationResponseDTO) => void;
  CONTEST_UPDATED: (payload: ContestUpdatedPayloadDTO) => void;
  CONTEST_FROZEN: (contest: ContestResponseDTO) => void;
  CONTEST_PAUSED: (contest: ContestResponseDTO) => void;
  CONTEST_RESUMED: (contest: ContestResponseDTO) => void;
  CONTEST_UNFROZEN: (data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionWithCodeAndExecutionsResponseDTO[];
  }) => void;
  PRINT_REQUEST_CREATED: (printRequest: PrintRequestResponseDTO) => void;
  PRINT_REQUEST_UPDATED: (printRequest: PrintRequestResponseDTO) => void;
  BALLOON_CREATED: (balloon: BalloonResponseDTO) => void;
  BALLOON_UPDATED: (balloon: BalloonResponseDTO) => void;
};

export interface AuditorDashboardRoomListener {
  /**
   * Subscribes to the auditor dashboard room for the specified contest.
   *
   * @param contestId The ID of the contest to subscribe to.
   * @param listeners An object containing the event listeners.
   * @param onDisconnect An optional callback invoked when the connection is disconnected.
   * @param onReconnect An optional callback invoked when the connection is reestablished.
   * @returns A promise that resolves when the subscription is successful.
   */
  subscribe(
    contestId: string,
    listeners: AuditorDashboardRoomEvents,
    onDisconnect?: () => void,
    onReconnect?: () => void,
  ): Promise<void>;

  /**
   * Unsubscribes from the auditor dashboard room.
   *
   * @returns A promise that resolves when the unsubscription is successful.
   */
  unsubscribe(): Promise<void>;
}
