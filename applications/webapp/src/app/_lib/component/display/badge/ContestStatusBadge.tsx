import React from "react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Badge } from "@/app/_lib/component/shadcn/badge";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";

type Props = React.ComponentProps<typeof Badge> & {
  status: ContestStatus;
};

/**
 * Displays a badge component styled according to the contest status.
 */
export function ContestStatusBadge({ status, ...props }: Props) {
  const text = <FormattedMessage id={I18nEnum.getContestStatus(status)} />;

  switch (status) {
    case ContestStatus.IN_PROGRESS:
      return (
        <Badge data-testid="badge-in-progress" {...props} variant="success">
          <span
            aria-hidden="true"
            className="bg-success size-1.5 animate-[live-pulse_2s_ease-out_infinite] rounded-full"
          />
          {text}
        </Badge>
      );
    case ContestStatus.PAUSED:
      return (
        <Badge data-testid="badge-paused" {...props} variant="warning">
          {text}
        </Badge>
      );
    case ContestStatus.ENDED:
      return (
        <Badge data-testid="badge-ended" {...props} variant="destructive">
          {text}
        </Badge>
      );
    case ContestStatus.NOT_STARTED:
      return (
        <Badge data-testid="badge-not-started" {...props} variant="outline">
          {text}
        </Badge>
      );
  }
}
