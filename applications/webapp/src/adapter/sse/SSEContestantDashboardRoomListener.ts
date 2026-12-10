import { SSERoomListener } from "@/adapter/sse/SSERoomListener";
import { Logger } from "@/port/output/logger/Logger";
import {
  ContestantDashboardRoomEvents,
  ContestantDashboardRoomListener,
} from "@/port/output/sse/ContestantDashboardRoomListener";

export class SSEContestantDashboardRoomListener
  extends SSERoomListener
  implements ContestantDashboardRoomListener
{
  private basePath = (contestId: string) =>
    `/v1/sse/contests/${contestId}/dashboard/contestant`;

  constructor(apiUrl: string, logger: Logger) {
    super(apiUrl, logger);
  }

  async subscribe(
    contestId: string,
    listeners: ContestantDashboardRoomEvents,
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
