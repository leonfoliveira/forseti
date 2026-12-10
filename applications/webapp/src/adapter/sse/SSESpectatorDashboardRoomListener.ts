import { SSERoomListener } from "@/adapter/sse/SSERoomListener";
import { Logger } from "@/port/output/logger/Logger";
import {
  SpectatorDashboardRoomEvents,
  SpectatorDashboardRoomListener,
} from "@/port/output/sse/SpectatorDashboardRoomListener";

export class SSESpectatorDashboardRoomListener
  extends SSERoomListener
  implements SpectatorDashboardRoomListener
{
  private basePath = (contestId: string) =>
    `/v1/sse/contests/${contestId}/dashboard/spectator`;

  constructor(apiUrl: string, logger: Logger) {
    super(apiUrl, logger);
  }

  async subscribe(
    contestId: string,
    listeners: SpectatorDashboardRoomEvents,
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
