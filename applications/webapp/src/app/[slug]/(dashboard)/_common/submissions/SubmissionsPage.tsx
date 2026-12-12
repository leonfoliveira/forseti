import clsx from "clsx";
import { ArrowUp10Icon, FunnelIcon, PlusIcon } from "lucide-react";
import React, { useMemo, useState } from "react";

import { ProblemLetterBadge } from "@/app/_lib/component/display/badge/ProblemLetterBadge";
import { SubmissionAnswerBadge } from "@/app/_lib/component/display/badge/SubmissionAnswerBadge";
import { SubmissionStatusBadge } from "@/app/_lib/component/display/badge/SubmissionStatusBadge";
import { InfiniteScroll } from "@/app/_lib/component/display/InfiniteScroll";
import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Alert, AlertDescription } from "@/app/_lib/component/shadcn/alert";
import { Button } from "@/app/_lib/component/shadcn/button";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import { Toggle } from "@/app/_lib/component/shadcn/toggle";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useNow } from "@/app/_lib/hook/useNow";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPageActionsMenu } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageActionsMenu";
import { SubmissionsPageForm } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageForm";
import {
  STALE_JUDGING_THRESHOLD_MS,
  SubmissionsPageJudgingWarning,
} from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageJudgingWarning";
import { SubmissionsPageRecommendedAnswer } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageRecommendedAnswer";
import { SubmissionsPageResubmitAll } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageResubmitAll";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { EntityUtil } from "@/util/EntityUtil";

const JUDGING_WARNING_CHECK_INTERVAL_MS = 30 * 1000;

type Props = {
  submissions:
    | SubmissionResponseDTO[]
    | SubmissionWithCodeResponseDTO[]
    | SubmissionWithCodeAndExecutionsResponseDTO[];
  memberSubmissions?: SubmissionWithCodeResponseDTO[];
  members: MemberResponseDTO[];
  problems: ProblemResponseDTO[];
  canDownloadAny?: boolean;
  canViewExecutions?: boolean;
  warnPendingJudging?: boolean;
  onCreate?: (submission: SubmissionWithCodeResponseDTO) => void;
  onEdit?: (submission: SubmissionWithCodeAndExecutionsResponseDTO) => void;
  onResubmitAll?: (
    submissions: SubmissionWithCodeAndExecutionsResponseDTO[],
  ) => void;
  onCreatePrintRequest?: (printRequest: PrintRequestResponseDTO) => void;
  /**
   * Whether older submissions may exist, to load them when the end of the table scrolls into view.
   */
  hasMore?: boolean;
  /**
   * Loads the next page of older submissions.
   */
  onLoadMore?: () => Promise<void>;
  /**
   * Whether older submissions of the member may exist, for the "only mine" view.
   */
  memberSubmissionsHasMore?: boolean;
  /**
   * Loads the next page of older submissions of the member.
   */
  onLoadMoreMemberSubmissions?: () => Promise<void>;
};

/**
 * A generic submissions page component for displaying contest submissions.
 */
export function SubmissionsPage({
  submissions,
  memberSubmissions,
  members,
  problems,
  canDownloadAny,
  canViewExecutions,
  warnPendingJudging,
  onCreate,
  onEdit,
  onResubmitAll,
  onCreatePrintRequest,
  hasMore,
  onLoadMore,
  memberSubmissionsHasMore,
  onLoadMoreMemberSubmissions,
}: Props) {
  const session = useAppSelector((state) => state.session);
  const contest = useAppSelector((state) => state.contest);
  const contestStatus = useContestStatusWatcher();
  const [isOnlyMine, setIsOnlyMine] = useState(false);
  const [isCreateFormOpen, setIsCreateFormOpen] = React.useState(false);
  const now = useNow(
    warnPendingJudging ? JUDGING_WARNING_CHECK_INTERVAL_MS : undefined,
  );

  const membersById = useMemo(() => EntityUtil.indexById(members), [members]);
  const problemsById = useMemo(
    () => EntityUtil.indexById(problems),
    [problems],
  );

  const canCreate = !!onCreate;
  const canEdit = !!onEdit;
  const isAutoJudgeEnabled = () =>
    contest.settings.autoJudgeMode !== AutoJudgeMode.DISABLED;
  const canResubmitAll = !!onResubmitAll && isAutoJudgeEnabled();
  const hasToolbar = memberSubmissions !== undefined || canResubmitAll;

  const memberSubmissionsMap = new Map(
    memberSubmissions?.map((s) => [s.id, s]) ?? [],
  );
  const mergedSubmissions = submissions.map(
    (s) => memberSubmissionsMap.get(s.id) ?? s,
  );

  const getJudgingWarning = (
    submission: SubmissionResponseDTO,
  ): "stale" | "manual" | "review" | undefined => {
    if (!warnPendingJudging || submission.status !== SubmissionStatus.JUDGING) {
      return undefined;
    }
    if (!isAutoJudgeEnabled()) {
      return "manual";
    }
    if (
      (submission as SubmissionWithCodeAndExecutionsResponseDTO)
        .recommendedAnswer
    ) {
      return "review";
    }
    const pendingMs = now - new Date(submission.updatedAt).getTime();
    return pendingMs > STALE_JUDGING_THRESHOLD_MS ? "stale" : undefined;
  };

  const hasCode = mergedSubmissions.some((s) => "code" in s && !!s.code);
  const hasAnyAction =
    canDownloadAny || canViewExecutions || canEdit || hasCode;
  const shouldSeeCreationComponents =
    canCreate && contestStatus === ContestStatus.IN_PROGRESS;

  return (
    <Page
      title="[slug].(dashboard)._common.submissions.SubmissionsPage.pageTitle"
      description="[slug].(dashboard)._common.submissions.SubmissionsPage.pageDescription"
      heading="_lib.component.layout.Navbar.submissions"
    >
      <div className="flex flex-col items-center">
        {/* Create Form */}
        {shouldSeeCreationComponents && isCreateFormOpen && (
          <SubmissionsPageForm
            onClose={() => setIsCreateFormOpen(false)}
            problems={problems}
            onCreate={onCreate}
          />
        )}

        {shouldSeeCreationComponents && !isCreateFormOpen && (
          <Button
            onClick={() => setIsCreateFormOpen(true)}
            data-testid="open-create-form-button"
          >
            <PlusIcon size={16} />
            <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.buttonNewSubmission" />
          </Button>
        )}
        {shouldSeeCreationComponents && (
          <Separator className="my-4 w-full max-w-4xl" />
        )}

        <Card className="w-full gap-4 py-4">
          <CardContent className="flex flex-col gap-4">
            {hasToolbar && (
              <div className="flex justify-end gap-2">
                {canResubmitAll && (
                  <SubmissionsPageResubmitAll
                    members={members}
                    problems={problems}
                    onResubmitAll={onResubmitAll!}
                  />
                )}
                {memberSubmissions !== undefined && (
                  <Toggle
                    variant="outline"
                    pressed={isOnlyMine}
                    onPressedChange={setIsOnlyMine}
                    data-testid="only-mine-toggle"
                  >
                    <FunnelIcon
                      className={clsx(isOnlyMine && "fill-current")}
                    />
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.toggleOnlyMine" />
                  </Toggle>
                )}
              </div>
            )}
            <Table data-testid="submissions-table">
              <TableHeader>
                <TableRow>
                  <TableHead>
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerTimestamp" />
                    <ArrowUp10Icon size={16} className="ml-1 inline" />
                  </TableHead>
                  <TableHead>
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerContestant" />
                  </TableHead>
                  <TableHead>
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerProblem" />
                  </TableHead>
                  <TableHead>
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerLanguage" />
                  </TableHead>
                  <TableHead className="text-right">
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerStatus" />
                  </TableHead>
                  <TableHead className="text-right">
                    <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerAnswer" />
                  </TableHead>
                  {hasAnyAction && (
                    <TableHead>
                      <span className="sr-only">
                        <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.headerActions" />
                      </span>
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {(isOnlyMine && memberSubmissions !== undefined
                  ? memberSubmissions.toSorted((a, b) =>
                      b.createdAt.localeCompare(a.createdAt),
                    )
                  : mergedSubmissions.toSorted((a, b) =>
                      b.createdAt.localeCompare(a.createdAt),
                    )
                ).map((submission) => {
                  const judgingWarning = getJudgingWarning(submission);
                  return (
                    <TableRow
                      key={submission.id}
                      className={clsx(
                        submission.memberId === session?.member.id &&
                          "bg-primary/5 font-bold",
                      )}
                      data-testid="submission-row"
                    >
                      <TableCell
                        className="text-muted-foreground"
                        data-testid="submission-timestamp"
                      >
                        <FormattedDateTime timestamp={submission.createdAt} />
                      </TableCell>
                      <TableCell data-testid="submission-member">
                        {membersById.get(submission.memberId)?.name}
                      </TableCell>
                      <TableCell data-testid="submission-problem">
                        {problemsById.has(submission.problemId) && (
                          <ProblemLetterBadge
                            problem={problemsById.get(submission.problemId)!}
                          />
                        )}
                      </TableCell>
                      <TableCell data-testid="submission-language">
                        <FormattedMessage
                          id={I18nEnum.getSubmissionLanguage(
                            submission.language,
                          )}
                        />
                      </TableCell>
                      <TableCell
                        className="text-right"
                        data-testid="submission-status"
                      >
                        <div className="inline-flex items-center gap-1">
                          {judgingWarning && (
                            <SubmissionsPageJudgingWarning
                              reason={judgingWarning}
                            />
                          )}
                          <SubmissionStatusBadge status={submission.status} />
                        </div>
                      </TableCell>
                      <TableCell
                        className="text-right"
                        data-testid="submission-answer"
                      >
                        {submission.answer ? (
                          <SubmissionAnswerBadge answer={submission.answer} />
                        ) : (
                          (
                            submission as SubmissionWithCodeAndExecutionsResponseDTO
                          ).recommendedAnswer && (
                            <SubmissionsPageRecommendedAnswer
                              submission={
                                submission as SubmissionWithCodeAndExecutionsResponseDTO
                              }
                              recommendedAnswer={
                                (
                                  submission as SubmissionWithCodeAndExecutionsResponseDTO
                                ).recommendedAnswer!
                              }
                              onAccept={onEdit}
                            />
                          )
                        )}
                      </TableCell>
                      {hasAnyAction && (
                        <TableCell data-testid="submission-actions">
                          <SubmissionsPageActionsMenu
                            submission={
                              submission as
                                | SubmissionWithCodeResponseDTO
                                | SubmissionWithCodeAndExecutionsResponseDTO
                            }
                            canDownloadAny={canDownloadAny}
                            canViewExecutions={canViewExecutions}
                            onEdit={onEdit}
                            onCreatePrintRequest={
                              !!(submission as any).code
                                ? onCreatePrintRequest
                                : undefined
                            }
                          />
                        </TableCell>
                      )}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            {isOnlyMine && memberSubmissions !== undefined
              ? onLoadMoreMemberSubmissions && (
                  <InfiniteScroll
                    key="member-submissions"
                    hasMore={memberSubmissionsHasMore}
                    onLoadMore={onLoadMoreMemberSubmissions}
                  />
                )
              : onLoadMore && (
                  <InfiniteScroll
                    key="submissions"
                    hasMore={hasMore}
                    onLoadMore={onLoadMore}
                  />
                )}

            <Alert className="bg-muted/50 py-2">
              <AlertDescription className="text-xs">
                <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPage.help" />
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
