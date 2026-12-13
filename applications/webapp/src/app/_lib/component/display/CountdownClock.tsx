import clsx from "clsx";
import { HourglassIcon } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

import { FormattedDuration } from "@/app/_lib/component/i18n/FormattedDuration";
import { ServerClock } from "@/util/ServerClock";

type Props = React.HtmlHTMLAttributes<HTMLSpanElement> & {
  to: Date;
  /**
   * Text read by screen readers before the remaining time, such as "Time remaining".
   */
  label?: string;
};

/**
 * A countdown clock component that counts down to a specified date and time.
 * On reaching zero, it can trigger an optional callback function.
 * It is a timer that screen readers do not announce on every tick; they read it when the user reaches it.
 */
export function CountdownClock({ to, label, ...props }: Props) {
  const [ms, setMs] = useState<number | undefined>();
  const interval = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    setMs(Math.max(0, to.getTime() - ServerClock.now()));

    interval.current = setInterval(() => {
      const diff = to.getTime() - ServerClock.now();
      if (diff === 0) {
        if (interval.current) clearInterval(interval.current);
      }
      setMs(Math.max(0, diff));
    }, 1000);

    return () => {
      if (interval.current) clearInterval(interval.current);
    };
  }, [to]);

  const isAboutToEnd = ms !== undefined && ms / 1000 / 60 < 20;

  return ms !== undefined ? (
    <>
      <div
        role="timer"
        data-testid="clock"
        {...props}
        className={clsx(
          "flex items-center gap-1.5",
          isAboutToEnd ? "text-destructive" : "text-foreground",
          props.className,
        )}
      >
        {label && <span className="sr-only">{label}</span>}
        <HourglassIcon
          size={14}
          data-icon="inline-start"
          className={clsx(
            "inline",
            isAboutToEnd ? "text-destructive" : "text-muted-foreground",
          )}
        />
        <FormattedDuration ms={ms} />
      </div>
    </>
  ) : (
    <span />
  );
}
