import { SSERoomListener } from "@/adapter/sse/SSERoomListener";
import { Logger } from "@/port/output/logger/Logger";
import {
  MemberPrivateRoomEvents,
  MemberPrivateRoomListener,
} from "@/port/output/sse/MemberPrivateRoomListener";

export class SSEMemberPrivateRoomListener
  extends SSERoomListener
  implements MemberPrivateRoomListener
{
  private basePath = (memberId: string) => `/v1/sse/members/${memberId}`;

  constructor(apiUrl: string, logger: Logger) {
    super(apiUrl, logger);
  }

  async subscribe(
    memberId: string,
    listeners: MemberPrivateRoomEvents,
    onDisconnect?: () => void,
    onReconnect?: () => void,
  ): Promise<void> {
    return super._subscribe(
      this.basePath(memberId),
      listeners,
      onDisconnect,
      onReconnect,
    );
  }
}
