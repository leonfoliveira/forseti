import { joiResolver } from "@hookform/resolvers/joi";
import {
  MessageCircleQuestionIcon,
  MessageCircleReplyIcon,
  SendIcon,
} from "lucide-react";
import { useForm } from "react-hook-form";

import { ConfirmationDialog } from "@/app/_lib/component/feedback/ConfirmationDialog";
import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { Form } from "@/app/_lib/component/form/Form";
import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Badge } from "@/app/_lib/component/shadcn/badge";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/app/_lib/component/shadcn/card";
import { FieldSet } from "@/app/_lib/component/shadcn/field";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { Textarea } from "@/app/_lib/component/shadcn/textarea";
import { useDialog } from "@/app/_lib/hook/useDialog";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import {
  ClarificationAnswerForm,
  ClarificationAnswerFormType,
} from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationAnswerForm";
import { Composition } from "@/config/composition";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";

type Props = {
  contestId: string;
  clarification: ClarificationResponseDTO;
  /** The member who asked, resolved from the dashboard members. */
  member?: MemberResponseDTO;
  /** The problem the clarification is about, resolved from the dashboard problems. */
  problem?: ProblemResponseDTO;
  /** The member who answered, resolved from the dashboard members. */
  answerMember?: MemberResponseDTO;
  onAnswer?: (data: ClarificationResponseDTO) => void;
  onPublish?: (data: ClarificationResponseDTO) => void;
};

export function ClarificationsPageCard({
  contestId,
  clarification,
  member,
  problem,
  answerMember,
  onAnswer,
  onPublish,
}: Props) {
  const answerState = useLoadableState();
  const publishState = useLoadableState();
  const toast = useToast();
  const publishDialog = useDialog();

  const canAnswer = !!onAnswer;
  const canPublish = !!onPublish;

  const form = useForm<ClarificationAnswerFormType>({
    resolver: joiResolver(ClarificationAnswerForm.schema),
    defaultValues: ClarificationAnswerForm.getDefault(),
  });

  async function answerClarification(data: ClarificationAnswerFormType) {
    Composition.logger.debug(
      `Answering clarification with data: ${JSON.stringify(data)}`,
    );
    answerState.start();

    try {
      const newClarification = await Composition.clarificationWriter.answer(
        contestId,
        clarification.id,
        ClarificationAnswerForm.toInputDTO(data, clarification.version),
      );

      toast.success(
        "[slug].(dashboard)._common.clarifications.ClarificationsPageCard.answerSuccess",
      );
      onAnswer?.(newClarification);
      answerState.finish();
      form.reset();
      Composition.logger.debug(
        `Clarification answered successfully: ${newClarification.id}`,
      );
    } catch (error) {
      await answerState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.clarifications.ClarificationsPageCard.answerFailed",
          ),
      });
    }
  }

  async function publishClarification() {
    Composition.logger.debug(
      `Publishing clarification with id: ${clarification.id}`,
    );
    publishState.start();

    try {
      const publishedClarification =
        await Composition.clarificationWriter.publish(
          contestId,
          clarification.id,
          clarification.version,
        );

      toast.success(
        "[slug].(dashboard)._common.clarifications.ClarificationsPageCard.publishSuccess",
      );
      onPublish?.(publishedClarification);
      publishState.finish();
      publishDialog.close();
      Composition.logger.debug(
        `Clarification published successfully: ${publishedClarification.id}`,
      );
    } catch (error) {
      await publishState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.clarifications.ClarificationsPageCard.publishFailed",
          ),
      });
    }
  }

  return (
    <Card
      className="border-l-primary gap-3 border-l-4 py-4"
      data-testid="clarification-card"
    >
      <CardContent>
        <div className="flex items-center gap-3">
          <div className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-md">
            <MessageCircleQuestionIcon size={18} />
          </div>
          <div className="w-full">
            <div className="flex justify-between">
              <p className="text-sm font-semibold">
                <span data-testid="clarification-member-name">
                  {member?.name}
                </span>
                {problem && (
                  <Badge
                    className="ml-2"
                    variant="secondary"
                    data-testid="clarification-problem-title"
                  >
                    <FormattedMessage
                      id="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.problem"
                      values={{ letter: problem.letter }}
                    />
                  </Badge>
                )}
              </p>
            </div>
            <p
              className="text-muted-foreground text-xs"
              data-testid="clarification-created-at"
            >
              <FormattedDateTime timestamp={clarification.createdAt} />
            </p>
          </div>
          <Badge
            variant={clarification.isPublic ? "success" : "outline"}
            data-testid="clarification-is-public-badge"
          >
            {clarification.isPublic ? (
              <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.public" />
            ) : (
              <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.private" />
            )}
          </Badge>
        </div>
        <p
          className="mt-3 text-sm leading-relaxed whitespace-pre-wrap"
          data-testid="clarification-text"
        >
          {clarification.text}
        </p>
      </CardContent>
      {!!clarification.answer || canAnswer ? <Separator /> : null}
      {!!clarification.answer || canAnswer ? (
        <CardFooter>
          {!!clarification.answer && (
            <div
              className="border-border w-full border-l-2 pl-4"
              data-testid="clarification-answer-card"
            >
              <div className="flex items-center gap-3">
                <div className="bg-success/10 text-success flex size-9 shrink-0 items-center justify-center rounded-md">
                  <MessageCircleReplyIcon size={18} />
                </div>
                <div>
                  <p
                    className="text-sm font-semibold"
                    data-testid="clarification-answer-member-name"
                  >
                    {answerMember?.name}
                  </p>
                  <p
                    className="text-muted-foreground text-xs"
                    data-testid="clarification-answer-created-at"
                  >
                    <FormattedDateTime
                      timestamp={clarification.answer.createdAt}
                    />
                  </p>
                </div>
              </div>
              <p
                className="mt-3 text-sm leading-relaxed whitespace-pre-wrap"
                data-testid="clarification-answer-text"
              >
                {clarification.answer.text}
              </p>
              {!clarification.isPublic && canPublish && (
                <div className="flex justify-end">
                  <AsyncButton
                    isLoading={publishState.isLoading}
                    onClick={publishDialog.open}
                    data-testid="clarification-publish-button"
                  >
                    <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.publish" />
                  </AsyncButton>
                </div>
              )}
            </div>
          )}
          {!clarification.answer && (
            <div className="flex-1" data-testid="clarification-answer-form">
              <Form onSubmit={form.handleSubmit(answerClarification)}>
                <FieldSet disabled={answerState.isLoading}>
                  <div className="flex flex-col items-end gap-3">
                    <ControlledField
                      form={form}
                      name="text"
                      label="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.answer"
                      field={
                        <Textarea data-testid="clarification-answer-textarea" />
                      }
                    />
                    <AsyncButton
                      type="submit"
                      icon={<SendIcon size={16} />}
                      isLoading={answerState.isLoading}
                      data-testid="clarification-answer-submit-button"
                    >
                      <FormattedMessage id="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.answer" />
                    </AsyncButton>
                  </div>
                </FieldSet>
              </Form>
            </div>
          )}
        </CardFooter>
      ) : null}

      <ConfirmationDialog
        isOpen={publishDialog.isOpen}
        title="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.publishClarification"
        description="[slug].(dashboard)._common.clarifications.ClarificationsPageCard.dialogDescription"
        onCancel={() => publishDialog.close()}
        onConfirm={() => publishClarification()}
        isLoading={publishState.isLoading}
      />
    </Card>
  );
}
