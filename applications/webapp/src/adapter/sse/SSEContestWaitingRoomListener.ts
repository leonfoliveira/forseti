import { SSERoomListener } from "@/adapter/sse/SSERoomListener";
import { Logger } from "@/port/output/logger/Logger";
import {
  ContestWaitingRoomEvents,
  ContestWaitingRoomListener,
} from "@/port/output/sse/ContestWaitingRoomListener";

export class SSEContestWaitingRoomListener
  extends SSERoomListener
  implements ContestWaitingRoomListener
{
  private basePath = (contestId: string) =>
    `/v1/sse/contests/${contestId}/waiting`;

  constructor(apiUrl: string, logger: Logger) {
    super(apiUrl, logger);
  }

  async subscribe(
    contestId: string,
    listeners: ContestWaitingRoomEvents,
    onDisconnect?: () => void,
    onReconnect?: () => void,
  ): Promise<void> {
    return super._subscribe(
      this.basePath(contestId),
      listeners,
      onDisconnect,
      onReconnect,
    );
  }
}
