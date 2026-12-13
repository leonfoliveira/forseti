import { useEffect, useState } from "react";

import { useAppSelector } from "@/app/_lib/store/Store";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { ContestUtil } from "@/util/ContestUtil";
import { ServerClock } from "@/util/ServerClock";

/**
 * Custom hook to watch the current contest status.
 * It automatically updates the status based on contest metadata changes and startAt/endAt times.
 */
export function useContestStatusWatcher() {
  const contest = useAppSelector((state) => state.contest);
  const [status, setStatus] = useState<ContestStatus>(
    ContestUtil.getStatus(contest),
  );

  useEffect(() => {
    setStatus(ContestUtil.getStatus(contest));

    const now = ServerClock.now();
    const start = new Date(contest.startAt).getTime();
    const end = new Date(contest.endAt).getTime();

    // Maximum setTimeout value (24.86 days)
    const MAX_TIMEOUT = 2147483647;

    let startTimeout: NodeJS.Timeout | null = null;
    let endTimeout: NodeJS.Timeout | null = null;

    if (start > now) {
      const startTimeoutValue = start - now;
      if (startTimeoutValue <= MAX_TIMEOUT) {
        startTimeout = setTimeout(() => {
          setStatus(ContestUtil.getStatus(contest));
        }, startTimeoutValue);
      }
    }

    if (end > now) {
      const endTimeoutValue = end - now;
      if (endTimeoutValue <= MAX_TIMEOUT) {
        endTimeout = setTimeout(() => {
          setStatus(ContestUtil.getStatus(contest));
        }, endTimeoutValue);
      }
    }

    return () => {
      if (startTimeout) clearTimeout(startTimeout);
      if (endTimeout) clearTimeout(endTimeout);
    };
  }, [contest]);

  return status;
}
