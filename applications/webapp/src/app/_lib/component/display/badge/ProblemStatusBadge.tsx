import React from "react";

import { Badge } from "@/app/_lib/component/shadcn/badge";
import { useAppSelector } from "@/app/_lib/store/Store";

type Props = React.ComponentProps<typeof Badge> & {
  isAccepted: boolean;
  acceptedAt?: string;
  wrongSubmissions: number;
  judgingSubmissions: number;
};

/**
 * Displays a badge component styled according to the problem resolution status.
 * If the problem is accepted, it shows the time taken to solve it since the contest started,
 * along with the number of wrong submissions if any.
 * If the problem is not accepted but has wrong submissions, it shows the count of wrong submissions.
 * If there are no submissions, it returns null (no badge displayed).
 */
export function ProblemStatusBadge({
  isAccepted,
  acceptedAt,
  wrongSubmissions,
  judgingSubmissions,
  ...props
}: Props) {
  const contest = useAppSelector((state) => state.contest);

  if (isAccepted && acceptedAt) {
    const diffMs = Math.max(
      0,
      new Date(acceptedAt).getTime() - new Date(contest.startAt).getTime(),
    );
    return (
      <Badge
        data-testid="badge-accepted"
        variant="ghost"
        {...props}
        className="text-success font-mono text-sm font-semibold"
      >
        {Math.floor(diffMs / 1000 / 60)}
        {wrongSubmissions > 0 && ` +${wrongSubmissions}`}
      </Badge>
    );
  } else if (wrongSubmissions > 0 && judgingSubmissions === 0) {
    return (
      <Badge
        data-testid="badge-refused"
        variant="ghost"
        {...props}
        className="text-destructive font-mono text-sm font-semibold"
      >
        {`+${wrongSubmissions}`}
      </Badge>
    );
  } else if (wrongSubmissions > 0 && judgingSubmissions > 0) {
    return (
      <Badge
        data-testid="badge-refused-judging"
        variant="ghost"
        {...props}
        className="text-warning font-mono text-sm font-semibold"
      >
        {`+${wrongSubmissions} (${judgingSubmissions})`}
      </Badge>
    );
  } else if (wrongSubmissions === 0 && judgingSubmissions > 0) {
    return (
      <Badge
        data-testid="badge-judging"
        variant="ghost"
        {...props}
        className="text-warning font-mono text-sm font-semibold"
      >
        {`(${judgingSubmissions})`}
      </Badge>
    );
  } else {
    return null;
  }
}
