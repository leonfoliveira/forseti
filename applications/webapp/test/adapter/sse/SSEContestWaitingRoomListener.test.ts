import { mock } from "jest-mock-extended";

import { SSEContestWaitingRoomListener } from "@/adapter/sse/SSEContestWaitingRoomListener";
import { Logger } from "@/port/output/logger/Logger";
import { eventSource } from "@/test/jest.setup";

describe("SSEContestWaitingRoomListener", () => {
  const listener = new SSEContestWaitingRoomListener(
    "http://localhost:8080",
    mock<Logger>(),
  );

  it("should subscribe to SSE", async () => {
    const contestId = "contest-1";
    const listeners = {
      CONTEST_UPDATED: jest.fn(),
      CONTEST_FORCE_STARTED: jest.fn(),
    };
    const onDisconnect = jest.fn();
    const onReconnect = jest.fn();

    const promise = listener.subscribe(
      contestId,
      listeners,
      onDisconnect,
      onReconnect,
    );
    eventSource.onopen();
    await promise;

    expect(global.EventSource).toHaveBeenCalledWith(
      "http://localhost:8080/v1/sse/contests/contest-1/waiting",
      { withCredentials: true },
    );
    for (const listener in listeners) {
      expect(eventSource.addEventListener).toHaveBeenCalledWith(
        listener,
        expect.any(Function),
      );
    }

    eventSource.onerror("error");
    expect(onDisconnect).toHaveBeenCalled();

    eventSource.onopen();
    expect(onReconnect).toHaveBeenCalled();
  });
});
