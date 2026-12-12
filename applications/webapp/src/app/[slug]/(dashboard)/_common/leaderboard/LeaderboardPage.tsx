import { clsx } from "clsx";
import {
  ArrowDown01Icon,
  AwardIcon,
  FlameIcon,
  ListChevronsDownUpIcon,
} from "lucide-react";
import { useMemo, useState } from "react";

import { ProblemLetterBadge } from "@/app/_lib/component/display/badge/ProblemLetterBadge";
import { ProblemStatusBadge } from "@/app/_lib/component/display/badge/ProblemStatusBadge";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Alert, AlertDescription } from "@/app/_lib/component/shadcn/alert";
import { Button } from "@/app/_lib/component/shadcn/button";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import {
  Field,
  FieldContent,
  FieldLabel,
} from "@/app/_lib/component/shadcn/field";
import { Switch } from "@/app/_lib/component/shadcn/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import { Toggle } from "@/app/_lib/component/shadcn/toggle";
import { useAppSelector } from "@/app/_lib/store/Store";
import { LeaderboardPageResolver } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPageResolver";
import { MemberType } from "@/domain/enumerate/MemberType";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";
import { EntityUtil } from "@/util/EntityUtil";

type Props = {
  members: MemberResponseDTO[];
  problems: ProblemResponseDTO[];
  leaderboard: LeaderboardResponseDTO;
  frozenLeaderboard?: LeaderboardResponseDTO;
};

/**
 * A generic leaderboard page component for displaying contest results.
 */
export function LeaderboardPage({
  members,
  problems,
  leaderboard,
  frozenLeaderboard,
}: Props) {
  const [doesShowUnofficial, setDoesShowUnofficial] = useState(true);
  const [doesShowUnfrozen, setDoesShowUnfrozen] = useState(false);
  const [doesShowRevealer, setDoesShowRevealer] = useState(false);
  const contest = useAppSelector((state) => state.contest);
  const session = useAppSelector((state) => state.session);

  const membersById = useMemo(() => EntityUtil.indexById(members), [members]);

  const isFrozen = ContestUtil.isFrozen(contest);
  const displayedLeaderboard =
    isFrozen && !doesShowUnfrozen && frozenLeaderboard
      ? frozenLeaderboard
      : leaderboard;

  const rows = displayedLeaderboard.rows
    .map((row) => ({ ...row, member: membersById.get(row.memberId) }))
    .filter(
      (row) =>
        row.member?.type === MemberType.CONTESTANT ||
        (doesShowUnofficial &&
          row.member?.type === MemberType.UNOFFICIAL_CONTESTANT),
    );

  function getMedal(rank?: number) {
    if (rank === undefined) {
      return null;
    }
    if (rank > 12) {
      return rank;
    }
    const color = [
      "text-yellow-500 fill-yellow-500",
      "text-slate-400 fill-slate-400",
      "text-amber-700 fill-amber-700",
    ][Math.floor((rank - 1) / 4)];
    return (
      <>
        <span className="inline-flex items-center gap-1 font-semibold">
          <AwardIcon
            className={clsx("fill-foreground inline h-5", color)}
            strokeWidth={3}
          />
          {rank}
        </span>
      </>
    );
  }

  return (
    <Page
      title="[slug].(dashboard)._common.leaderboard.LeaderboardPage.pageTitle"
      description="[slug].(dashboard)._common.leaderboard.LeaderboardPage.pageDescription"
      heading="_lib.component.layout.Navbar.leaderboard"
    >
      <Card className="gap-4 py-4">
        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <Field orientation="horizontal" className="w-fit!">
              <Switch
                id="doesShowUnofficial"
                checked={doesShowUnofficial}
                onCheckedChange={setDoesShowUnofficial}
                data-testid="does-show-unofficial"
              />
              <FieldContent>
                <FieldLabel htmlFor="doesShowUnofficial">
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.showUnnoficial" />
                </FieldLabel>
              </FieldContent>
            </Field>
            <div className="flex items-center gap-2">
              {isFrozen && !!frozenLeaderboard && (
                <>
                  <Toggle
                    variant="outline"
                    pressed={doesShowUnfrozen}
                    onPressedChange={setDoesShowUnfrozen}
                    data-testid="unfrozen-toggle"
                  >
                    <FlameIcon
                      className={clsx(doesShowUnfrozen && "fill-current")}
                    />
                    <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.unfrozenState" />
                  </Toggle>
                  <Button
                    variant="outline"
                    onClick={() => setDoesShowRevealer(true)}
                    data-testid="revealer"
                  >
                    <ListChevronsDownUpIcon />
                    <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.revealer" />
                  </Button>
                </>
              )}
            </div>
          </div>
          <Table data-testid="leaderboard-table">
            <TableHeader>
              <TableRow>
                <TableHead>
                  <ArrowDown01Icon size={16} />
                  <span className="sr-only">
                    <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerRank" />
                  </span>
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerContestant" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerScore" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.headerPenalty" />
                </TableHead>
                {problems.map((problem) => (
                  <TableHead key={problem.id} className="text-center">
                    <ProblemLetterBadge problem={problem} />
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.memberId}
                  // Marks the signed-in member's own row for screen readers, as the highlight does visually
                  aria-current={
                    row.memberId === session?.member.id ? "true" : undefined
                  }
                  className={clsx(
                    row.memberId === session?.member.id &&
                      "bg-primary/5 font-bold",
                  )}
                  data-testid="leaderboard-member-row"
                >
                  <TableCell data-testid="member-rank">
                    {getMedal(doesShowUnofficial ? row.overallRank : row.rank)}
                  </TableCell>
                  <TableCell data-testid="member-name">
                    {row.member?.type === MemberType.UNOFFICIAL_CONTESTANT ? (
                      <span className="text-muted-foreground">
                        <FormattedMessage
                          id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.unnoficialName"
                          values={{ name: row.member.name }}
                        />
                      </span>
                    ) : (
                      row.member?.name
                    )}
                  </TableCell>
                  <TableCell
                    className="font-semibold"
                    data-testid="member-score"
                  >
                    {row.score}
                  </TableCell>
                  <TableCell
                    className="text-muted-foreground"
                    data-testid="member-penalty"
                  >
                    {row.penalty}
                  </TableCell>
                  {row.cells.map((cell) => (
                    <TableCell
                      key={cell.problemId}
                      className="text-center"
                      data-testid="member-problem"
                    >
                      <ProblemStatusBadge
                        isAccepted={cell.isAccepted}
                        acceptedAt={cell.acceptedAt}
                        wrongSubmissions={cell.wrongSubmissions}
                        judgingSubmissions={cell.judgingSubmissions}
                      />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Alert className="bg-muted/50 py-2">
            <AlertDescription className="text-xs">
              <FormattedMessage id="[slug].(dashboard)._common.leaderboard.LeaderboardPage.help" />
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {isFrozen && !!frozenLeaderboard && doesShowRevealer && (
        <LeaderboardPageResolver
          members={members}
          problems={problems}
          leaderboard={leaderboard}
          frozenLeaderboard={frozenLeaderboard}
          onClose={() => setDoesShowRevealer(false)}
        />
      )}
    </Page>
  );
}
