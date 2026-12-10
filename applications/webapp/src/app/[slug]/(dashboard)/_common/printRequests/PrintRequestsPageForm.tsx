import { joiResolver } from "@hookform/resolvers/joi";
import { PrinterIcon } from "lucide-react";
import { useRef } from "react";
import { useForm } from "react-hook-form";

import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { Form } from "@/app/_lib/component/form/Form";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/_lib/component/shadcn/card";
import { FieldSet } from "@/app/_lib/component/shadcn/field";
import { Input } from "@/app/_lib/component/shadcn/input";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { useAppSelector } from "@/app/_lib/store/Store";
import {
  PrintRequestForm,
  PrintRequestFormType,
} from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestForm";
import { Composition } from "@/config/composition";
import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";

type Props = {
  onClose: () => void;
  onCreate: (printRequest: PrintRequestResponseDTO) => void;
};

export function PrintRequestsPageForm({ onClose, onCreate }: Props) {
  const contestId = useAppSelector((state) => state.contest.id);
  const createPrintRequestState = useLoadableState();
  const toast = useToast();

  const form = useForm<PrintRequestFormType>({
    resolver: joiResolver(PrintRequestForm.schema),
    defaultValues: PrintRequestForm.getDefault(),
  });
  const formRef = useRef<HTMLFormElement>(null);

  async function createPrintRequest(data: PrintRequestFormType) {
    Composition.logger.debug("Creating print request for an uploaded file");
    createPrintRequestState.start();

    try {
      const attachment = await Composition.attachmentWriter.upload(
        contestId,
        AttachmentContext.SUBMISSION_CODE,
        data.file[0],
      );
      const printRequest = await Composition.printRequestWriter.create(
        contestId,
        { attachmentId: attachment.id },
      );

      toast.success(
        "[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.createSuccess",
      );
      onCreate(printRequest);
      form.reset();
      formRef.current?.reset();
      createPrintRequestState.finish();
      Composition.logger.debug(
        `Print request created successfully: ${printRequest.id}`,
      );

      onClose();
    } catch (error) {
      await createPrintRequestState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.createFailed",
          ),
      });
    }
  }

  return (
    <Card className="w-full max-w-4xl" data-testid="print-request-form">
      <CardHeader>
        <CardTitle>
          <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.title" />
        </CardTitle>
        <CardDescription>
          <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.subtitle" />
        </CardDescription>
      </CardHeader>
      <Separator />
      <CardContent>
        <Form ref={formRef} onSubmit={form.handleSubmit(createPrintRequest)}>
          <FieldSet disabled={createPrintRequestState.isLoading}>
            <ControlledField
              form={form}
              name="file"
              label="[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.fileLabel"
              field={
                <Input type="file" data-testid="print-request-form-file" />
              }
            />
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                data-testid="print-request-form-cancel"
              >
                <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.cancel" />
              </Button>
              <AsyncButton
                type="submit"
                icon={<PrinterIcon size={16} />}
                isLoading={createPrintRequestState.isLoading}
                data-testid="print-request-form-submit"
              >
                <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageForm.submit" />
              </AsyncButton>
            </div>
          </FieldSet>
        </Form>
      </CardContent>
    </Card>
  );
}
