import { act, screen } from "@testing-library/react";

import { CountdownClock } from "@/app/_lib/component/display/CountdownClock";
import { renderWithProviders } from "@/test/render-with-providers";

describe("CountdownClock", () => {
  it("renders remaining duration and clears the interval when unmounted", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const clearInterval = jest.spyOn(global, "clearInterval");

    const { unmount } = await renderWithProviders(
      <CountdownClock to={new Date("2026-01-01T00:01:02Z")} />,
    );

    expect(await screen.findByTestId("clock")).toHaveTextContent("00:01:02");
    await act(async () => jest.advanceTimersByTime(1000));
    expect(screen.getByTestId("clock")).toHaveTextContent("00:01:01");

    unmount();
    expect(clearInterval).toHaveBeenCalled();
  });

  it("uses the regular colors when more than 20 minutes remain", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    await renderWithProviders(
      <CountdownClock to={new Date("2026-01-01T00:20:01Z")} />,
    );

    const clock = await screen.findByTestId("clock");
    expect(clock).toHaveClass("text-foreground");
    expect(clock).not.toHaveClass("text-destructive");
    const icon = clock.querySelector("svg");
    expect(icon).toHaveClass("text-muted-foreground");
    expect(icon).not.toHaveClass("text-destructive");
  });

  it("uses only the destructive color in the last 20 minutes", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    await renderWithProviders(
      <CountdownClock to={new Date("2026-01-01T00:19:59Z")} />,
    );

    const clock = await screen.findByTestId("clock");
    expect(clock).toHaveClass("text-destructive");
    expect(clock).not.toHaveClass("text-foreground");
    const icon = clock.querySelector("svg");
    expect(icon).toHaveClass("text-destructive");
    expect(icon).not.toHaveClass("text-muted-foreground");
  });

  it("turns destructive when the remaining time drops below 20 minutes", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    await renderWithProviders(
      <CountdownClock to={new Date("2026-01-01T00:20:01Z")} />,
    );

    expect(await screen.findByTestId("clock")).toHaveClass("text-foreground");
    await act(async () => jest.advanceTimersByTime(2000));
    expect(screen.getByTestId("clock")).toHaveClass("text-destructive");
    expect(screen.getByTestId("clock")).not.toHaveClass("text-foreground");
  });

  it("is a timer with a label for screen readers", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));

    await renderWithProviders(
      <CountdownClock
        to={new Date("2026-01-01T00:01:02Z")}
        label="Time remaining"
      />,
    );

    expect(await screen.findByRole("timer")).toHaveTextContent(
      /^Time remaining.*00:01:02$/,
    );
  });
});
