import { joiResolver } from "@hookform/resolvers/joi";
import { GavelIcon } from "lucide-react";
import { useForm } from "react-hook-form";

import { ConfirmationDialog } from "@/app/_lib/component/feedback/ConfirmationDialog";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { Form } from "@/app/_lib/component/form/Form";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { DropdownMenuItem } from "@/app/_lib/component/shadcn/dropdown-menu";
import { FieldSet } from "@/app/_lib/component/shadcn/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/app/_lib/component/shadcn/native-select";
import { useDialog } from "@/app/_lib/hook/useDialog";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { useAppSelector } from "@/app/_lib/store/Store";
import {
  SubmissionJudgeForm,
  SubmissionJudgeFormType,
} from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionJudgeForm";
import { Composition } from "@/config/composition";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

type Props = {
  submission: SubmissionWithCodeAndExecutionsResponseDTO;
  onClose: () => void;
  onJudge: (submission: SubmissionWithCodeAndExecutionsResponseDTO) => void;
};

export function SubmissionsPageActionJudge({
  submission,
  onClose,
  onJudge,
}: Props) {
  const contestId = useAppSelector((state) => state.contest.id);
  const judgeState = useLoadableState();
  const toast = useToast();
  const dialog = useDialog();

  const judgeForm = useForm<SubmissionJudgeFormType>({
    resolver: joiResolver(SubmissionJudgeForm.schema),
    defaultValues: SubmissionJudgeForm.getDefault(),
  });

  async function judgeSubmission(data: SubmissionJudgeFormType) {
    Composition.logger.debug(
      `Judging submission with data: ${JSON.stringify(data)}`,
    );
    judgeState.start();

    try {
      const updatedSubmission = await Composition.submissionWriter.updateAnswer(
        contestId,
        submission.id,
        data.answer,
        submission.version,
      );

      toast.success(
        "[slug].(dashboard)._common.submissions.SubmissionsPageActionJudge.judgeSuccess",
      );
      onJudge(updatedSubmission);
      judgeForm.reset();
      dialog.close();
      judgeState.finish();
      Composition.logger.debug("Submission judged successfully");

      onClose();
    } catch (error) {
      await judgeState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.submissions.SubmissionsPageActionJudge.judgeFailed",
          ),
      });
    }
  }

  return (
    <>
      <DropdownMenuItem
        onClick={(e) => {
          e.preventDefault();
          dialog.open();
        }}
        data-testid="submissions-page-action-judge"
      >
        <GavelIcon />
        <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageActionJudge.menuItemJudge" />
      </DropdownMenuItem>

      <ConfirmationDialog
        isOpen={dialog.isOpen}
        title="[slug].(dashboard)._common.submissions.SubmissionsPageActionJudge.judgeDialogTitle"
        description="[slug].(dashboard)._common.submissions.SubmissionsPageActionJudge.judgeDialogDescription"
        content={
          <Form
            onSubmit={judgeForm.handleSubmit(judgeSubmission)}
            className="my-3 w-full"
          >
            <FieldSet disabled={judgeState.isLoading}>
              <ControlledField
                form={judgeForm}
                name="answer"
                label="[slug].(dashboard)._common.submissions.SubmissionsPageActionJudge.labelAnswer"
                field={
                  <NativeSelect data-testid="submission-judge-form-answer">
                    <NativeSelectOption value="" disabled />
                    {Object.keys(SubmissionAnswer).map((answer) => (
                      <NativeSelectOption key={answer} value={answer}>
                        <FormattedMessage
                          id={I18nEnum.getSubmissionAnswer(
                            answer as SubmissionAnswer,
                          )}
                        />
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                }
              />
            </FieldSet>
          </Form>
        }
        onCancel={dialog.close}
        onConfirm={judgeForm.handleSubmit(judgeSubmission)}
        isLoading={judgeState.isLoading}
      />
    </>
  );
}
