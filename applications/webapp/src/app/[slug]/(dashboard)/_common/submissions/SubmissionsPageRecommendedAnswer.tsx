import { CheckIcon } from "lucide-react";

import { SubmissionAnswerBadge } from "@/app/_lib/component/display/badge/SubmissionAnswerBadge";
import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

type Props = {
  submission: SubmissionWithCodeAndExecutionsResponseDTO;
  recommendedAnswer: SubmissionAnswer;
  onAccept?: (submission: SubmissionWithCodeAndExecutionsResponseDTO) => void;
};

/**
 * Displays the autojudge verdict waiting for a judge to confirm it, with low opacity.
 * When onAccept is given, a small check button next to it applies the verdict.
 */
export function SubmissionsPageRecommendedAnswer({
  submission,
  recommendedAnswer,
  onAccept,
}: Props) {
  const contestId = useAppSelector((state) => state.contest.id);
  const acceptState = useLoadableState();
  const toast = useToast();

  const badge = (
    <span
      className="inline-flex opacity-60"
      data-testid="submission-recommended-answer"
    >
      <SubmissionAnswerBadge answer={recommendedAnswer} />
    </span>
  );

  if (!onAccept) {
    return badge;
  }

  async function accept() {
    acceptState.start();
    try {
      const updatedSubmission = await Composition.submissionWriter.updateAnswer(
        contestId,
        submission.id,
        recommendedAnswer,
        submission.version,
      );
      toast.success(
        "[slug].(dashboard)._common.submissions.SubmissionsPageRecommendedAnswer.acceptSuccess",
      );
      acceptState.finish();
      onAccept!(updatedSubmission);
    } catch (error) {
      await acceptState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.submissions.SubmissionsPageRecommendedAnswer.acceptFailed",
          ),
      });
    }
  }

  return (
    <span className="inline-flex items-center gap-1">
      {badge}
      <Tooltip>
        <TooltipTrigger asChild>
          <AsyncButton
            type="button"
            size="icon-xs"
            variant="outline"
            onClick={accept}
            isLoading={acceptState.isLoading}
            icon={<CheckIcon />}
            data-testid="submission-recommended-answer-accept"
          >
            <span className="sr-only">
              <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageRecommendedAnswer.acceptTooltip" />
            </span>
          </AsyncButton>
        </TooltipTrigger>
        <TooltipContent>
          <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageRecommendedAnswer.acceptTooltip" />
        </TooltipContent>
      </Tooltip>
    </span>
  );
}
