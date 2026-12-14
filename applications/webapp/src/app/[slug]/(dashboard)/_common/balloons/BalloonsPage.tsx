import clsx from "clsx";
import { useMemo } from "react";

import { ProblemLetterBadge } from "@/app/_lib/component/display/badge/ProblemLetterBadge";
import { InfiniteScroll } from "@/app/_lib/component/display/InfiniteScroll";
import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Badge } from "@/app/_lib/component/shadcn/badge";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import { BalloonsPageDeliverButton } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPageDeliverButton";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { EntityUtil } from "@/util/EntityUtil";

type Props = {
  members: MemberResponseDTO[];
  problems: ProblemResponseDTO[];
  balloons: BalloonResponseDTO[];
  /**
   * Whether older items may exist, to load them when the end of the list scrolls into view.
   */
  hasMore?: boolean;
  /**
   * Loads the next page of older items.
   */
  onLoadMore?: () => Promise<void>;
  /**
   * Called with the balloon a member delivered. Members who cannot deliver balloons see the queue read-only.
   */
  onDeliver?: (balloon: BalloonResponseDTO) => void;
};

/**
 * Orders the queue as staff work through it: balloons waiting for delivery first, oldest solution first, then the
 * delivered ones, most recently delivered first.
 */
function sortQueue(balloons: BalloonResponseDTO[]): BalloonResponseDTO[] {
  const pending = balloons
    .filter((it) => !it.deliveredAt)
    .toSorted((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const delivered = balloons
    .filter((it) => !!it.deliveredAt)
    .toSorted((a, b) => b.deliveredAt!.localeCompare(a.deliveredAt!));
  return [...pending, ...delivered];
}

export function BalloonsPage({
  members,
  problems,
  balloons,
  hasMore,
  onLoadMore,
  onDeliver,
}: Props) {
  const membersById = useMemo(() => EntityUtil.indexById(members), [members]);
  const problemsById = useMemo(
    () => EntityUtil.indexById(problems),
    [problems],
  );
  const queue = useMemo(() => sortQueue(balloons), [balloons]);

  return (
    <Page
      title="[slug].(dashboard)._common.balloons.BalloonsPage.title"
      description="[slug].(dashboard)._common.balloons.BalloonsPage.subtitle"
      heading="_lib.component.layout.Navbar.balloons"
    >
      <Card className="w-full gap-4 py-4">
        <CardContent>
          <Table data-testid="balloons-table">
            <TableHeader>
              <TableRow>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.headerSubmittedAt" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.headerContestant" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.headerProblem" />
                </TableHead>
                <TableHead className="text-right">
                  <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.headerStatus" />
                </TableHead>
                {onDeliver && (
                  <TableHead>
                    <span className="sr-only">
                      <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.headerActions" />
                    </span>
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {queue.map((balloon) => {
                const problem = problemsById.get(balloon.problemId);
                return (
                  <TableRow
                    key={balloon.id}
                    className={clsx(balloon.deliveredAt && "opacity-50")}
                    data-testid="balloon-row"
                  >
                    <TableCell data-testid="balloon-submitted-at">
                      <FormattedDateTime timestamp={balloon.submittedAt} />
                    </TableCell>
                    <TableCell data-testid="balloon-contestant">
                      {membersById.get(balloon.memberId)?.name}
                    </TableCell>
                    <TableCell data-testid="balloon-problem">
                      {problem && <ProblemLetterBadge problem={problem} />}
                    </TableCell>
                    <TableCell
                      className="text-right"
                      data-testid="balloon-status"
                    >
                      {balloon.deliveredAt ? (
                        <Badge variant="success">
                          <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.statusDelivered" />
                        </Badge>
                      ) : (
                        <Badge variant="outline">
                          <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.statusPending" />
                        </Badge>
                      )}
                    </TableCell>
                    {onDeliver && (
                      <TableCell className="text-right">
                        {!balloon.deliveredAt && (
                          <BalloonsPageDeliverButton
                            balloon={balloon}
                            onDeliver={onDeliver}
                          />
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          {queue.length === 0 && (
            <p
              className="text-muted-foreground py-6 text-center text-sm"
              data-testid="balloons-empty"
            >
              <FormattedMessage id="[slug].(dashboard)._common.balloons.BalloonsPage.empty" />
            </p>
          )}
          {onLoadMore && (
            <InfiniteScroll hasMore={hasMore} onLoadMore={onLoadMore} />
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
