import { SSERoomListener } from "@/adapter/sse/SSERoomListener";
import { Logger } from "@/port/output/logger/Logger";
import {
  AdminDashboardRoomEvents,
  AdminDashboardRoomListener,
} from "@/port/output/sse/AdminDashboardRoomListener";

export class SSEAdminDashboardRoomListener
  extends SSERoomListener
  implements AdminDashboardRoomListener
{
  private basePath = (contestId: string) =>
    `/v1/sse/contests/${contestId}/dashboard/admin`;

  constructor(apiUrl: string, logger: Logger) {
    super(apiUrl, logger);
  }

  async subscribe(
    contestId: string,
    listeners: AdminDashboardRoomEvents,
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
