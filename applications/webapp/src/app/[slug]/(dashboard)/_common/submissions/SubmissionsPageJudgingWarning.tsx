import { TriangleAlertIcon } from "lucide-react";
import React from "react";
import { useTranslation } from "react-i18next";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";

/**
 * How long a submission may stay in JUDGING before it is flagged as possibly stuck.
 * Enqueueing for the autojudge happens after commit on a best-effort basis, so a
 * submission whose message was lost would otherwise stay JUDGING with no signal.
 */
export const STALE_JUDGING_THRESHOLD_MINUTES = 5;
export const STALE_JUDGING_THRESHOLD_MS =
  STALE_JUDGING_THRESHOLD_MINUTES * 60 * 1000;

type Props = {
  reason: "stale" | "manual" | "review";
};

/**
 * Warning icon for a JUDGING submission that needs a judge's attention: either it is
 * stale (likely never reached the autojudge), the autojudge is disabled and it
 * must be judged manually, or the autojudge verdict is a recommendation to review.
 */
export function SubmissionsPageJudgingWarning({ reason }: Props) {
  const { t } = useTranslation();
  const message =
    reason === "stale"
      ? t(
          "[slug].(dashboard)._common.submissions.SubmissionsPageJudgingWarning.stale",
          { minutes: STALE_JUDGING_THRESHOLD_MINUTES },
        )
      : reason === "review"
        ? t(
            "[slug].(dashboard)._common.submissions.SubmissionsPageJudgingWarning.review",
          )
        : t(
            "[slug].(dashboard)._common.submissions.SubmissionsPageJudgingWarning.manual",
          );

  // A button, so keyboard users can focus it to show the tooltip and screen readers read the warning
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={message}
          className="focus-visible:ring-ring inline-flex size-6 items-center justify-center rounded-sm outline-none focus-visible:ring-[3px]"
          data-testid={`submission-${reason}-judging-warning`}
        >
          <TriangleAlertIcon size={16} className="text-warning" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{message}</TooltipContent>
    </Tooltip>
  );
}
