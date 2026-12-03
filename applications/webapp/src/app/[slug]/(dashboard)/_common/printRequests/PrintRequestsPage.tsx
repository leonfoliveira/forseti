import clsx from "clsx";
import { ArrowUp10Icon } from "lucide-react";

import { PrintRequestStatusBadge } from "@/app/_lib/component/display/badge/PrintRequestStatusBadge";
import { ProblemLetterBadge } from "@/app/_lib/component/display/badge/ProblemLetterBadge";
import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import { Table, TableBody, TableCell } from "@/app/_lib/component/shadcn/table";
import {
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import { PrintRequestsPageActions } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPageActions";
import { Composition } from "@/config/composition";
import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";

type Props = {
  printRequests: PrintRequestResponseDTO[];
} & (
  | {
      canUpdate: true;
      onUpdate: (printRequest: PrintRequestResponseDTO) => void;
    }
  | {
      canUpdate?: false;
      onUpdate?: (printRequest: PrintRequestResponseDTO) => void;
    }
);

export function PrintRequestsPage({
  printRequests,
  canUpdate,
  onUpdate,
}: Props) {
  Composition.logger.debug(`Current print requests: ${printRequests.length}`);

  return (
    <Page
      title="[slug].(dashboard)._common.printRequests.PrintRequestsPage.title"
      description="[slug].(dashboard)._common.printRequests.PrintRequestsPage.subtitle"
    >
      <Card className="w-full gap-4 py-4">
        <CardContent>
          <Table data-testid="print-requests-table">
            <TableHeader>
              <TableRow>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerTimestamp" />
                  <ArrowUp10Icon size={16} className="ml-1 inline" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerContestant" />
                </TableHead>
                <TableHead>
                  <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerProblem" />
                </TableHead>
                <TableHead className="text-right">
                  <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerStatus" />
                </TableHead>
                {canUpdate && <TableHead></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {printRequests
                .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))
                .map((printRequest) => (
                  <TableRow
                    key={printRequest.id}
                    className={clsx(
                      printRequest.status !== PrintRequestStatus.PENDING &&
                        "opacity-50",
                    )}
                    data-testid="print-request-row"
                  >
                    <TableCell data-testid="print-request-timestamp">
                      <FormattedDateTime timestamp={printRequest.createdAt} />
                    </TableCell>
                    <TableCell data-testid="print-request-contestant">
                      {printRequest.submission.member.name}
                    </TableCell>
                    <TableCell data-testid="print-request-problem">
                      <ProblemLetterBadge
                        problem={printRequest.submission.problem}
                      />
                    </TableCell>
                    <TableCell
                      className="text-right"
                      data-testid="print-request-status"
                    >
                      <PrintRequestStatusBadge status={printRequest.status} />
                    </TableCell>
                    {canUpdate && (
                      <TableCell className="text-right">
                        <PrintRequestsPageActions
                          printRequest={printRequest}
                          onUpdate={onUpdate}
                          data-testid="print-request-actions"
                        />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </Page>
  );
}
