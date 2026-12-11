import { TriangleAlertIcon } from "lucide-react";
import React from "react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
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
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <TriangleAlertIcon
          size={16}
          className="text-warning"
          data-testid={`submission-${reason}-judging-warning`}
        />
      </TooltipTrigger>
      <TooltipContent>
        {reason === "stale" ? (
          <FormattedMessage
            id="[slug].(dashboard)._common.submissions.SubmissionsPageJudgingWarning.stale"
            values={{ minutes: STALE_JUDGING_THRESHOLD_MINUTES }}
          />
        ) : reason === "review" ? (
          <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageJudgingWarning.review" />
        ) : (
          <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageJudgingWarning.manual" />
        )}
      </TooltipContent>
    </Tooltip>
  );
}
