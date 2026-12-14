import { CheckIcon, PrinterIcon, XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";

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
import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";

type Props = {
  printRequest: PrintRequestResponseDTO;
  onUpdate: (printRequest: PrintRequestResponseDTO) => void;
};

export function PrintRequestsPageActions({ printRequest, onUpdate }: Props) {
  const { t } = useTranslation();
  const contestId = useAppSelector((state) => state.contest.id);
  const printLoadableState = useLoadableState();
  const completeLoadableState = useLoadableState();
  const rejectLoadableState = useLoadableState();
  const toast = useToast();

  async function print() {
    try {
      printLoadableState.start();
      await Composition.attachmentReader.print(
        contestId,
        printRequest.attachment,
      );
      printLoadableState.finish();
    } catch (error) {
      await printLoadableState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.printFailed",
          ),
      });
    }
  }

  async function updateStatus(status: PrintRequestStatus) {
    const loadableState =
      status === PrintRequestStatus.COMPLETED
        ? completeLoadableState
        : rejectLoadableState;

    try {
      loadableState.start();
      const updatedPrintRequest =
        await Composition.printRequestWriter.updateStatus(
          contestId,
          printRequest.id,
          { status, version: printRequest.version },
        );
      onUpdate(updatedPrintRequest);
      loadableState.finish();
    } catch (error) {
      await loadableState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.updateFailed",
          ),
      });
    }
  }

  const isAnyUpdateStatusLoadableStateLoading =
    completeLoadableState.isLoading || rejectLoadableState.isLoading;

  return (
    <div className="flex justify-end space-x-2">
      <Tooltip>
        <TooltipTrigger asChild>
          <AsyncButton
            aria-label={t(
              "[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.print",
            )}
            type="button"
            size="xs"
            data-testid="print-print-request-button"
            onClick={print}
            isLoading={printLoadableState.isLoading}
          >
            <PrinterIcon />
          </AsyncButton>
        </TooltipTrigger>
        <TooltipContent>
          <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.print" />
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <AsyncButton
            aria-label={t(
              "[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.complete",
            )}
            type="button"
            size="xs"
            data-testid="complete-print-request-button"
            onClick={() => updateStatus(PrintRequestStatus.COMPLETED)}
            isLoading={completeLoadableState.isLoading}
            disabled={
              printRequest.status !== PrintRequestStatus.PENDING ||
              isAnyUpdateStatusLoadableStateLoading
            }
          >
            <CheckIcon />
          </AsyncButton>
        </TooltipTrigger>
        <TooltipContent>
          <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.complete" />
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger asChild>
          <AsyncButton
            aria-label={t(
              "[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.reject",
            )}
            type="button"
            size="xs"
            data-testid="reject-print-request-button"
            onClick={() => updateStatus(PrintRequestStatus.REFUSED)}
            isLoading={rejectLoadableState.isLoading}
            disabled={
              printRequest.status !== PrintRequestStatus.PENDING ||
              isAnyUpdateStatusLoadableStateLoading
            }
          >
            <XIcon />
          </AsyncButton>
        </TooltipTrigger>
        <TooltipContent>
          <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPageActions.reject" />
        </TooltipContent>
      </Tooltip>
    </div>
  );
}
