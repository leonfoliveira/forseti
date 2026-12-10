import { joiResolver } from "@hookform/resolvers/joi";
import { RefreshCwIcon, TriangleAlertIcon } from "lucide-react";
import { useForm } from "react-hook-form";

import { ConfirmationDialog } from "@/app/_lib/component/feedback/ConfirmationDialog";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { Form } from "@/app/_lib/component/form/Form";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import { Checkbox } from "@/app/_lib/component/shadcn/checkbox";
import { FieldSet } from "@/app/_lib/component/shadcn/field";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/app/_lib/component/shadcn/native-select";
import { useDialog } from "@/app/_lib/hook/useDialog";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { useAppSelector } from "@/app/_lib/store/Store";
import {
  SubmissionsResubmitAllForm,
  SubmissionsResubmitAllFormType,
} from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsResubmitAllForm";
import { Composition } from "@/config/composition";
import { MemberType } from "@/domain/enumerate/MemberType";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";

type Props = {
  members: MemberResponseDTO[];
  problems: ProblemResponseDTO[];
  onResubmitAll: (
    submissions: SubmissionWithCodeAndExecutionsResponseDTO[],
  ) => void;
};

const CONTESTANT_TYPES = [
  MemberType.CONTESTANT,
  MemberType.UNOFFICIAL_CONTESTANT,
];

/**
 * Button and confirmation dialog to send every submission matching the chosen filters back to the autojudge.
 */
export function SubmissionsPageResubmitAll({
  members,
  problems,
  onResubmitAll,
}: Props) {
  const contestId = useAppSelector((state) => state.contest.id);
  const resubmitState = useLoadableState();
  const toast = useToast();
  const dialog = useDialog();

  const form = useForm<SubmissionsResubmitAllFormType>({
    resolver: joiResolver(SubmissionsResubmitAllForm.schema),
    defaultValues: SubmissionsResubmitAllForm.getDefault(),
  });

  const contestants = members.filter((member) =>
    CONTESTANT_TYPES.includes(member.type),
  );

  function close() {
    form.reset();
    dialog.close();
  }

  async function resubmitAll(data: SubmissionsResubmitAllFormType) {
    const filters = SubmissionsResubmitAllForm.toRequestDTO(data);
    Composition.logger.debug(
      `Resubmitting submissions with filters: ${JSON.stringify(filters)}`,
    );
    resubmitState.start();

    try {
      const submissions = await Composition.submissionWriter.resubmitAll(
        contestId,
        filters,
      );

      toast.success(
        "[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.resubmitSuccess",
        { count: submissions.length },
      );
      onResubmitAll(submissions);
      close();
      resubmitState.finish();
      Composition.logger.debug(
        `${submissions.length} submissions resubmitted successfully`,
      );
    } catch (error) {
      await resubmitState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.resubmitFailed",
          ),
      });
    }
  }

  return (
    <>
      <Button
        variant="outline"
        onClick={dialog.open}
        data-testid="submissions-page-resubmit-all"
      >
        <RefreshCwIcon />
        <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.button" />
      </Button>

      <ConfirmationDialog
        isOpen={dialog.isOpen}
        icon={<TriangleAlertIcon />}
        title="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.dialogTitle"
        description="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.dialogDescription"
        content={
          <Form
            onSubmit={form.handleSubmit(resubmitAll)}
            className="my-3 w-full"
          >
            <FieldSet disabled={resubmitState.isLoading}>
              <ControlledField
                form={form}
                name="memberId"
                label="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.labelMember"
                field={
                  <NativeSelect data-testid="submissions-resubmit-all-form-member">
                    <NativeSelectOption value="">
                      <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.optionAllMembers" />
                    </NativeSelectOption>
                    {contestants.map((member) => (
                      <NativeSelectOption key={member.id} value={member.id}>
                        {member.name}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                }
              />
              <ControlledField
                form={form}
                name="problemId"
                label="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.labelProblem"
                field={
                  <NativeSelect data-testid="submissions-resubmit-all-form-problem">
                    <NativeSelectOption value="">
                      <FormattedMessage id="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.optionAllProblems" />
                    </NativeSelectOption>
                    {problems.map((problem) => (
                      <NativeSelectOption key={problem.id} value={problem.id}>
                        {problem.letter}. {problem.title}
                      </NativeSelectOption>
                    ))}
                  </NativeSelect>
                }
              />
              <ControlledField
                form={form}
                name="isOnlyFailed"
                label="[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.labelOnlyFailed"
                field={
                  <Checkbox data-testid="submissions-resubmit-all-form-only-failed" />
                }
              />
            </FieldSet>
          </Form>
        }
        onCancel={close}
        onConfirm={form.handleSubmit(resubmitAll)}
        isLoading={resubmitState.isLoading}
      />
    </>
  );
}
