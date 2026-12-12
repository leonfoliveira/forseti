import clsx from "clsx";
import { ArrowUp10Icon, PlusIcon } from "lucide-react";
import { useMemo, useState } from "react";

import { PrintRequestStatusBadge } from "@/app/_lib/component/display/badge/PrintRequestStatusBadge";
import { InfiniteScroll } from "@/app/_lib/component/display/InfiniteScroll";
import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import { Button } from "@/app/_lib/component/shadcn/button";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { Table, TableBody, TableCell } from "@/app/_lib/component/shadcn/table";
import {
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { PrintRequestsPageActions } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPageActions";
import { PrintRequestsPageForm } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPageForm";
import { Composition } from "@/config/composition";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { EntityUtil } from "@/util/EntityUtil";

type Props = {
  members: MemberResponseDTO[];
  printRequests: PrintRequestResponseDTO[];
  onCreate?: (printRequest: PrintRequestResponseDTO) => void;
  /**
   * Whether older items may exist, to load them when the end of the list scrolls into view.
   */
  hasMore?: boolean;
  /**
   * Loads the next page of older items.
   */
  onLoadMore?: () => Promise<void>;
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
  members,
  printRequests,
  onCreate,
  canUpdate,
  onUpdate,
  hasMore,
  onLoadMore,
}: Props) {
  const [isCreateFormOpen, setIsCreateFormOpen] = useState(false);
  const membersById = useMemo(() => EntityUtil.indexById(members), [members]);
  const contestStatus = useContestStatusWatcher();
  Composition.logger.debug(`Current print requests: ${printRequests.length}`);

  const canCreate = !!onCreate && contestStatus === ContestStatus.IN_PROGRESS;

  return (
    <Page
      title="[slug].(dashboard)._common.printRequests.PrintRequestsPage.title"
      description="[slug].(dashboard)._common.printRequests.PrintRequestsPage.subtitle"
      heading="_lib.component.layout.Navbar.printRequests"
    >
      {canCreate && (
        <div className="flex flex-col items-center">
          {isCreateFormOpen ? (
            <PrintRequestsPageForm
              onClose={() => setIsCreateFormOpen(false)}
              onCreate={onCreate}
            />
          ) : (
            <Button
              onClick={() => setIsCreateFormOpen(true)}
              data-testid="open-create-print-request-form-button"
            >
              <PlusIcon size={16} />
              <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.buttonNewPrintRequest" />
            </Button>
          )}
          <Separator className="my-4 w-full max-w-4xl" />
        </div>
      )}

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
                  <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerFile" />
                </TableHead>
                <TableHead className="text-right">
                  <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerStatus" />
                </TableHead>
                {canUpdate && (
                  <TableHead>
                    <span className="sr-only">
                      <FormattedMessage id="[slug].(dashboard)._common.printRequests.PrintRequestsPage.headerActions" />
                    </span>
                  </TableHead>
                )}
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
                      {membersById.get(printRequest.memberId)?.name}
                    </TableCell>
                    <TableCell data-testid="print-request-file">
                      {printRequest.attachment.filename}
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
          {onLoadMore && (
            <InfiniteScroll hasMore={hasMore} onLoadMore={onLoadMore} />
          )}
        </CardContent>
      </Card>
    </Page>
  );
}
