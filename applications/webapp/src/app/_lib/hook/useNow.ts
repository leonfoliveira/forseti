import { useEffect, useState } from "react";

/**
 * Custom hook that returns the current time in milliseconds, refreshed every `intervalMs`.
 * When `intervalMs` is undefined, the time is read once and never refreshed.
 */
export function useNow(intervalMs?: number) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (intervalMs === undefined) return;

    const interval = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(interval);
  }, [intervalMs]);

  return now;
}
