import { mock } from "jest-mock-extended";

import { SSEMemberPrivateRoomListener } from "@/adapter/sse/SSEMemberPrivateRoomListener";
import { Logger } from "@/port/output/logger/Logger";
import { eventSource } from "@/test/jest.setup";

describe("SSEMemberPrivateRoomListener", () => {
  const listener = new SSEMemberPrivateRoomListener(
    "http://localhost:8080",
    mock<Logger>(),
  );

  it("should subscribe to SSE", async () => {
    const contestId = "contest-1";
    const listeners = {
      SUBMISSION_CREATED: jest.fn(),
      SUBMISSION_UPDATED: jest.fn(),
      CLARIFICATION_CREATED: jest.fn(),
      CLARIFICATION_ANSWERED: jest.fn(),
      PRINT_REQUEST_CREATED: jest.fn(),
      PRINT_REQUEST_UPDATED: jest.fn(),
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
