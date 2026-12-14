import { act, screen } from "@testing-library/react";
import { useNavigate } from "react-router-dom";

import { WaitPage } from "@/app/[slug]/(dashboard)/_common/WaitPage";
import { Composition } from "@/config/composition";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestWaitingRoomEvents } from "@/port/output/sse/ContestWaitingRoomListener";
import { MockDate } from "@/test/mock/MockDate";
import { MockContestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { ServerClock } from "@/util/ServerClock";

describe("WaitPage", () => {
  let contest: ContestResponseDTO;

  // Built per test, since tests advance the fake clock
  beforeEach(() => {
    contest = MockContestResponseDTO({
      startAt: MockDate.now().future(1).toISOString(),
    });
  });

  function getListener<K extends keyof ContestWaitingRoomEvents>(event: K) {
    const handlers = (
      Composition.contestWaitingRoomListener.subscribe as jest.Mock
    ).mock.calls[0][1] as ContestWaitingRoomEvents;
    return handlers[event];
  }

  it("explains that the contest is not yet available", async () => {
    await renderWithProviders(<WaitPage />, { contest });

    expect(screen.getByTestId("wait-page")).toHaveTextContent(
      "contest has not started yet",
    );
  });

  it("reloads page when contest has already started", async () => {
    await renderWithProviders(<WaitPage />, {
      contest: MockContestResponseDTO({
        startAt: MockDate.now().past(1).toISOString(),
      }),
    });

    expect(useNavigate()).toHaveBeenCalledWith(0);
  });

  it("waits for the start by the server clock when the local clock is ahead", async () => {
    const local = Date.now();
    // The local clock is two hours ahead of the server
    ServerClock.sync(local - 2 * 60 * 60 * 1000, local, local);

    try {
      await renderWithProviders(<WaitPage />, { contest });

      await act(async () => {
        // Past the start by the local clock, before it by the server's
        jest.advanceTimersByTime(2 * 60 * 60 * 1000);
      });
      expect(useNavigate()).not.toHaveBeenCalledWith(0);

      await act(async () => {
        jest.advanceTimersByTime(60 * 60 * 1000);
      });
      expect(useNavigate()).toHaveBeenCalledWith(0);
    } finally {
      ServerClock.reset();
    }
  });

  it("reloads page when contest starts", async () => {
    await renderWithProviders(<WaitPage />, { contest });

    await act(async () => {
      jest.advanceTimersByTime(60 * 60 * 1000);
    });

    expect(useNavigate()).toHaveBeenCalledWith(0);
  });

  it("subscribes to the contest waiting room and unsubscribes on unmount", async () => {
    const { unmount } = await renderWithProviders(<WaitPage />, { contest });

    expect(
      Composition.contestWaitingRoomListener.subscribe,
    ).toHaveBeenCalledWith(
      contest.id,
      {
        CONTEST_UPDATED: expect.any(Function),
        CONTEST_FORCE_STARTED: expect.any(Function),
      },
      expect.any(Function),
      expect.any(Function),
    );
    expect(screen.getByTestId("listener-status")).toHaveAttribute(
      "data-status",
      ListenerStatus.CONNECTED,
    );

    unmount();
    expect(
      Composition.contestWaitingRoomListener.unsubscribe,
    ).toHaveBeenCalled();
  });

  it("marks the listener as failed when it cannot connect or disconnects", async () => {
    (
      Composition.contestWaitingRoomListener.subscribe as jest.Mock
    ).mockRejectedValueOnce(new Error("Failed to connect"));

    await renderWithProviders(<WaitPage />, { contest });

    expect(screen.getByTestId("listener-status")).toHaveAttribute(
      "data-status",
      ListenerStatus.FAILURE,
    );
    expect(screen.getByTestId("disconnection-banner")).toBeInTheDocument();
  });

  it("follows the listener disconnections and reconnections", async () => {
    await renderWithProviders(<WaitPage />, { contest });
    const [, , onDisconnect, onReconnect] = (
      Composition.contestWaitingRoomListener.subscribe as jest.Mock
    ).mock.calls[0];

    expect(
      screen.queryByTestId("disconnection-banner"),
    ).not.toBeInTheDocument();

    act(() => onDisconnect());
    expect(screen.getByTestId("listener-status")).toHaveAttribute(
      "data-status",
      ListenerStatus.FAILURE,
    );
    expect(screen.getByTestId("disconnection-banner")).toBeInTheDocument();

    act(() => onReconnect());
    expect(screen.getByTestId("listener-status")).toHaveAttribute(
      "data-status",
      ListenerStatus.CONNECTED,
    );
    expect(
      screen.queryByTestId("disconnection-banner"),
    ).not.toBeInTheDocument();
  });

  it("logs when it cannot unsubscribe", async () => {
    (
      Composition.contestWaitingRoomListener.unsubscribe as jest.Mock
    ).mockRejectedValueOnce(new Error("Failed to disconnect"));
    const { unmount } = await renderWithProviders(<WaitPage />, { contest });

    unmount();
    await act(async () => {});

    expect(Composition.logger.error).toHaveBeenCalledWith(
      "Failed to disconnect sse listeners:",
      expect.any(Error),
    );
  });

  it("reloads page when the contest is force started", async () => {
    const { store } = await renderWithProviders(<WaitPage />, { contest });
    const started = { ...contest, startAt: MockDate.now().toISOString() };

    act(() => getListener("CONTEST_FORCE_STARTED")(started));

    expect(store.getState().contest).toEqual(started);
    expect(useNavigate()).toHaveBeenCalledWith(0);
  });

  it("keeps waiting with the new start time when the contest is updated", async () => {
    const { store } = await renderWithProviders(<WaitPage />, { contest });
    const updated = {
      ...contest,
      title: "Renamed",
      startAt: MockDate.now().future(2).toISOString(),
    };

    act(() => getListener("CONTEST_UPDATED")(updated));

    expect(store.getState().contest).toEqual(updated);
    expect(useNavigate()).not.toHaveBeenCalled();
  });

  it("moves to the new slug when the contest slug changes", async () => {
    await renderWithProviders(<WaitPage />, { contest });

    act(() =>
      getListener("CONTEST_UPDATED")({ ...contest, slug: "renamed-contest" }),
    );

    expect(useNavigate()).toHaveBeenCalledWith("/renamed-contest", {
      replace: true,
    });
  });
});
