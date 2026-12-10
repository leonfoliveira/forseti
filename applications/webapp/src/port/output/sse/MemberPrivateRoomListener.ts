import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

/**
 * Handlers for each event streamed by the room, keyed by event name.
 */
export type MemberPrivateRoomEvents = {
  SUBMISSION_CREATED: (submission: SubmissionWithCodeResponseDTO) => void;
  SUBMISSION_UPDATED: (submission: SubmissionWithCodeResponseDTO) => void;
  CLARIFICATION_CREATED: (clarification: ClarificationResponseDTO) => void;
  CLARIFICATION_ANSWERED: (clarification: ClarificationResponseDTO) => void;
  PRINT_REQUEST_CREATED: (printRequest: PrintRequestResponseDTO) => void;
  PRINT_REQUEST_UPDATED: (printRequest: PrintRequestResponseDTO) => void;
};

export interface MemberPrivateRoomListener {
  /**
   * Subscribes to the member private room for the specified contest.
   *
   * @param contestId The ID of the contest to subscribe to.
   * @param listeners An object containing the event listeners.
   * @param onDisconnect An optional callback invoked when the connection is disconnected.
   * @param onReconnect An optional callback invoked when the connection is reestablished.
   * @returns A promise that resolves when the subscription is successful.
   */
  subscribe(
    contestId: string,
    listeners: MemberPrivateRoomEvents,
    onDisconnect?: () => void,
    onReconnect?: () => void,
  ): Promise<void>;

  /**
   * Unsubscribes from the member private room.
   *
   * @returns A promise that resolves when the unsubscription is successful.
   */
  unsubscribe(): Promise<void>;
}
