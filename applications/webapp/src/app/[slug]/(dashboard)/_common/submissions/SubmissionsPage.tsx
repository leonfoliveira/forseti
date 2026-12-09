import clsx from "clsx";
import {
  ArrowUp10Icon,
  FunnelIcon,
  PlusIcon,
  TriangleAlertIcon,
} from "lucide-react";
import React, { useState } from "react";

import { ProblemLetterBadge } from "@/app/_lib/component/display/badge/ProblemLetterBadge";
import { SubmissionAnswerBadge } from "@/app/_lib/component/display/badge/SubmissionAnswerBadge";
import { SubmissionStatusBadge } from "@/app/_lib/component/display/badge/SubmissionStatusBadge";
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useNow } from "@/app/_lib/hook/useNow";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { useAppSelector } from "@/app/_lib/store/Store";
import { SubmissionsPageActionsMenu } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageActionsMenu";
import { SubmissionsPageForm } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageForm";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

/**
 * How long a submission may stay in JUDGING before it is flagged as possibly stuck.
 * Enqueueing for the autojudge happens after commit on a best-effort basis, so a
 * submission whose message was lost would otherwise stay JUDGING with no signal.
 */
export const STALE_JUDGING_THRESHOLD_MINUTES = 5;
const STALE_JUDGING_THRESHOLD_MS = STALE_JUDGING_THRESHOLD_MINUTES * 60 * 1000;
const STALE_JUDGING_CHECK_INTERVAL_MS = 30 * 1000;

type Props = {
  submissions:
    | SubmissionResponseDTO[]
    | SubmissionWithCodeResponseDTO[]
    | SubmissionWithCodeAndExecutionsResponseDTO[];
  memberSubmissions?: SubmissionWithCodeResponseDTO[];
  problems: ProblemResponseDTO[];
  canDownloadAny?: boolean;
  canViewExecutions?: boolean;
  warnStaleJudging?: boolean;
  onCreate?: (submission: SubmissionWithCodeResponseDTO) => void;
  onEdit?: (submission: SubmissionWithCodeAndExecutionsResponseDTO) => void;
  onCreatePrintRequest?: (printRequest: PrintRequestResponseDTO) => void;
};

/**
 * A generic submissions page component for displaying contest submissions.
 */
export function SubmissionsPage({
  submissions,
  memberSubmissions,
  problems,
  canDownloadAny,
  canViewExecutions,
  warnStaleJudging,
  onCreate,
  onEdit,
  onCreatePrintRequest,
}: Props) {
  const session = useAppSelector((state) => state.session);
  const contestStatus = useContestStatusWatcher();
  const [isOnlyMine, setIsOnlyMine] = useState(false);
  const [isCreateFormOpen, setIsCreateFormOpen] = React.useState(false);
  const now = useNow(
    warnStaleJudging ? STALE_JUDGING_CHECK_INTERVAL_MS : undefined,
  );

  const canCreate = !!onCreate;
  const canEdit = !!onEdit;

  const memberSubmissionsMap = new Map(
    memberSubmissions?.map((s) => [s.id, s]) ?? [],
  );
  const mergedSubmissions = submissions.map(
    (s) => memberSubmissionsMap.get(s.id) ?? s,
  );

  const hasCode = mergedSubmissions.some((s) => "code" in s && !!s.code);
  const hasAnyAction =
    canDownloadAny || canViewExecutions || canEdit || hasCode;
  const shouldSeeCreationComponents =
    canCreate && contestStatus === ContestStatus.IN_PROGRESS;

  return (
    <Page
      title="[slug].(dashboard)._common.submissions.SubmissionsPage.pageTitle"
      description="[slug].(dashboard)._common.submissions.SubmissionsPage.pageDescription"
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
            {memberSubmissions !== undefined && (
              <div className="flex justify-end">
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
                  {hasAnyAction && <TableHead></TableHead>}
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
                ).map((submission) => (
                  <TableRow
                    key={submission.id}
                    className={clsx(
                      submission.member.id === session?.member.id &&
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
                      {submission.member.name}
                    </TableCell>
                    <TableCell data-testid="submission-problem">
                      <ProblemLetterBadge problem={submission.problem} />
                    </TableCell>
                    <TableCell data-testid="submission-language">
                      <FormattedMessage
                        id={I18nEnum.getSubmissionLanguage(submission.language)}
                      />
                    </TableCell>
                    <TableCell
                      className="text-right"
                      data-testid="submission-status"
                    >
                      <div className="inline-flex items-center gap-1">
                        {warnStaleJudging &&
                          submission.status === SubmissionStatus.JUDGING &&
                          now - new Date(submission.updatedAt).getTime() >
                            STALE_JUDGING_THRESHOLD_MS && (
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <TriangleAlertIcon
                                  size={16}
                                  className="text-warning"
                                  data-testid="submission-stale-judging-warning"
                                />
                              </TooltipTrigger>
                              <TooltipContent>
                                <FormattedMessage
                                  id="[slug].(dashboard)._common.submissions.SubmissionsPage.staleJudgingWarning"
                                  values={{
                                    minutes: STALE_JUDGING_THRESHOLD_MINUTES,
                                  }}
                                />
                              </TooltipContent>
                            </Tooltip>
                          )}
                        <SubmissionStatusBadge status={submission.status} />
                      </div>
                    </TableCell>
                    <TableCell
                      className="text-right"
                      data-testid="submission-answer"
                    >
                      {submission.answer && (
                        <SubmissionAnswerBadge answer={submission.answer} />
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
                ))}
              </TableBody>
            </Table>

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
