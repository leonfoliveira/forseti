import { SSERoomListener } from "@/adapter/sse/SSERoomListener";
import { Logger } from "@/port/output/logger/Logger";
import {
  JudgeDashboardRoomEvents,
  JudgeDashboardRoomListener,
} from "@/port/output/sse/JudgeDashboardRoomListener";

export class SSEJudgeDashboardRoomListener
  extends SSERoomListener
  implements JudgeDashboardRoomListener
{
  private basePath = (contestId: string) =>
    `/v1/sse/contests/${contestId}/dashboard/judge`;

  constructor(apiUrl: string, logger: Logger) {
    super(apiUrl, logger);
  }

  async subscribe(
    contestId: string,
    listeners: JudgeDashboardRoomEvents,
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
