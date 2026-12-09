import { act } from "@testing-library/react";

import { useNow } from "@/app/_lib/hook/useNow";
import { renderHookWithProviders } from "@/test/render-with-providers";

describe("useNow hook", () => {
  it("refreshes the current time on every interval", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const start = Date.now();

    const { result } = await renderHookWithProviders(() => useNow(1000));
    expect(result.current).toBe(start);

    await act(async () => jest.advanceTimersByTime(1000));
    expect(result.current).toBe(start + 1000);
  });

  it("does not refresh when no interval is given", async () => {
    jest.setSystemTime(new Date("2026-01-01T00:00:00Z"));
    const start = Date.now();

    const { result } = await renderHookWithProviders(() => useNow());

    await act(async () => jest.advanceTimersByTime(60 * 1000));
    expect(result.current).toBe(start);
  });
});
