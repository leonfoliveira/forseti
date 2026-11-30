import { SSEStaffDashboardRoomListener } from "@/infrastructure/sse/SSEStaffDashboardRoomListener";
import { eventSource } from "@/test/jest.setup";

describe("SSEStaffDashboardRoomListener", () => {
  const listener = new SSEStaffDashboardRoomListener("http://localhost:8080");

  it("should subscribe to SSE", async () => {
    const contestId = "contest-1";
    const listeners = {
      LEADERBOARD_CELL_UPDATED: jest.fn(),
      SUBMISSION_CREATED: jest.fn(),
      SUBMISSION_UPDATED: jest.fn(),
      ANNOUNCEMENT_CREATED: jest.fn(),
      CLARIFICATION_PUBLISHED: jest.fn(),
      CONTEST_FROZEN: jest.fn(),
      CONTEST_UNFROZEN: jest.fn(),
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
