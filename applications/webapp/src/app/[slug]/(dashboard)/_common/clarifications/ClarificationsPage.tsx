import { MessageCircleQuestionIcon, PlusIcon } from "lucide-react";
import React, { useMemo } from "react";

import { InfiniteScroll } from "@/app/_lib/component/display/InfiniteScroll";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Alert, AlertDescription } from "@/app/_lib/component/shadcn/alert";
import { Button } from "@/app/_lib/component/shadcn/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/app/_lib/component/shadcn/empty";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useAppSelector } from "@/app/_lib/store/Store";
import { ClarificationsPageCard } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPageCard";
import { ClarificationsPageForm } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPageForm";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { EntityUtil } from "@/util/EntityUtil";

type Props = {
  members: MemberResponseDTO[];
  problems: ProblemResponseDTO[];
  clarifications: ClarificationResponseDTO[];
  onCreate?: (clarification: ClarificationResponseDTO) => void;
  onAnswer?: (clarification: ClarificationResponseDTO) => void;
  onPublish?: (clarification: ClarificationResponseDTO) => void;
  /**
   * Whether older items may exist, to load them when the end of the list scrolls into view.
   */
  hasMore?: boolean;
  /**
   * Loads the next page of older items.
   */
  onLoadMore?: () => Promise<void>;
};

/**
 * Displays the clarifications page where users can view, request, and answer clarifications for contest problems.
 **/
export function ClarificationsPage({
  members,
  problems,
  clarifications,
  onCreate,
  onAnswer,
  onPublish,
  hasMore,
  onLoadMore,
}: Props) {
  const contestId = useAppSelector((state) => state.contest.id);
  const contestStatus = useContestStatusWatcher();
  const [isCreateFormOpen, setIsCreateFormOpen] = React.useState(false);

  const membersById = useMemo(() => EntityUtil.indexById(members), [members]);
  const problemsById = useMemo(
    () => EntityUtil.indexById(problems),
    [problems],
  );

  const canCreate = !!onCreate;

  const shouldSeeCreationComponents =
    canCreate && contestStatus === ContestStatus.IN_PROGRESS;

  return (
    <Page
      title="[slug].(dashboard)._common.clarifications.ClarificationPage.pageTitle"
      description="[slug].(dashboard)._common.clarifications.ClarificationPage.pageDescription"
      heading="_lib.component.layout.Navbar.clarifications"
    >
      <div className="flex flex-col items-center">
        {/* Create Form */}
        {shouldSeeCreationComponents && isCreateFormOpen && (
          <ClarificationsPageForm
            contestId={contestId}
            onClose={() => setIsCreateFormOpen(false)}
            onCreate={onCreate}
            problems={problems}
          />
        )}
        {shouldSeeCreationComponents && !isCreateFormOpen && (
          <Button
            onClick={() => setIsCreateFormOpen(true)}
            data-testid="open-create-form-button"
          >
            <PlusIcon size={16} />
            <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationPage.newClarification" />
          </Button>
        )}
        {shouldSeeCreationComponents && (
          <Separator className="my-4 w-full max-w-4xl" />
        )}

        {/* Empty State */}
        {clarifications.length == 0 && (
          <Empty data-testid="empty">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <MessageCircleQuestionIcon size={48} />
              </EmptyMedia>
              <EmptyTitle>
                <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationPage.emptyTitle" />
              </EmptyTitle>
            </EmptyHeader>
            <EmptyDescription>
              <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationPage.emptyDescription" />
            </EmptyDescription>
          </Empty>
        )}
        {/* Items */}
        {clarifications.length > 0 && (
          <div
            className="w-full max-w-4xl space-y-3"
            data-testid="clarifications-list"
          >
            {clarifications
              .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
              .map((clarification) => (
                <ClarificationsPageCard
                  key={clarification.id}
                  contestId={contestId}
                  clarification={clarification}
                  member={membersById.get(clarification.memberId)}
                  problem={
                    clarification.problemId
                      ? problemsById.get(clarification.problemId)
                      : undefined
                  }
                  answerMember={
                    clarification.answer
                      ? membersById.get(clarification.answer.memberId)
                      : undefined
                  }
                  onAnswer={onAnswer}
                  onPublish={onPublish}
                />
              ))}
          </div>
        )}
        {onLoadMore && (
          <InfiniteScroll hasMore={hasMore} onLoadMore={onLoadMore} />
        )}
        <Alert className="bg-muted/50 mt-4 w-full max-w-4xl py-2">
          <AlertDescription className="text-xs">
            <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationPage.help" />
          </AlertDescription>
        </Alert>
      </div>
    </Page>
  );
}
