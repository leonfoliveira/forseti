import { useEffect, useState } from "react";

import { ServerClock } from "@/util/ServerClock";

/**
 * Custom hook that returns the current server time in milliseconds, refreshed every `intervalMs`.
 * When `intervalMs` is undefined, the time is read once and never refreshed.
 */
export function useNow(intervalMs?: number) {
  const [now, setNow] = useState(() => ServerClock.now());

  useEffect(() => {
    if (intervalMs === undefined) return;

    const interval = setInterval(() => setNow(ServerClock.now()), intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);

  return now;
}
