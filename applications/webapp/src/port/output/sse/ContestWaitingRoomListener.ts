import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";

/**
 * Handlers for each event streamed by the room, keyed by event name.
 */
export type ContestWaitingRoomEvents = {
  CONTEST_UPDATED: (contest: ContestResponseDTO) => void;
  CONTEST_FORCE_STARTED: (contest: ContestResponseDTO) => void;
};

export interface ContestWaitingRoomListener {
  /**
   * Subscribes to the waiting room of the specified contest, open to everyone.
   *
   * @param contestId The ID of the contest to subscribe to.
   * @param listeners An object containing the event listeners.
   * @param onDisconnect An optional callback invoked when the connection is disconnected.
   * @param onReconnect An optional callback invoked when the connection is reestablished.
   * @returns A promise that resolves when the subscription is successful.
   */
  subscribe(
    contestId: string,
    listeners: ContestWaitingRoomEvents,
    onDisconnect?: () => void,
    onReconnect?: () => void,
  ): Promise<void>;

  /**
   * Unsubscribes from the contest waiting room.
   *
   * @returns A promise that resolves when the unsubscription is successful.
   */
  unsubscribe(): Promise<void>;
}
