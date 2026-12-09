import { expect, Page } from "playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Member } from "@/test/entity/Member";
import { PrintRequest, PrintRequestStatus } from "@/test/entity/PrintRequest";
import { FileUtil } from "@/test/util/FileUtil";

export class ActorOnPrintRequestsPage extends Actor {
  constructor(page: Page, member: Member) {
    super(page, member);
  }

  async checkPrintRequests(printRequests: PrintRequest[]) {
    const printRequestsTable = this.page.getByTestId("print-requests-table");

    const printRequestRows =
      printRequestsTable.getByTestId("print-request-row");
    await expect(printRequestRows).toHaveCount(printRequests.length);

    for (let i = 0; i < printRequests.length; i++) {
      const printRequestRow = printRequestRows.nth(i);
      const printRequest = printRequests[i];
      await printRequestRow.scrollIntoViewIfNeeded();

      const timestampCell = printRequestRow.getByTestId(
        "print-request-timestamp",
      );
      const contestantCell = printRequestRow.getByTestId(
        "print-request-contestant",
      );
      const fileCell = printRequestRow.getByTestId("print-request-file");
      const statusCell = printRequestRow.getByTestId("print-request-status");

      await expect(timestampCell).not.toBeEmpty();
      await expect(contestantCell).toHaveText(printRequest.member.name);
      await expect(fileCell).toHaveText(printRequest.filename);
      await expect(statusCell).toHaveText(printRequest.status);
    }
  }

  async createPrintRequest(filename: string) {
    const printRequestsTable = this.page.getByTestId("print-requests-table");
    const printRequestRows =
      printRequestsTable.getByTestId("print-request-row");
    const printRequestRowsCountBefore = await printRequestRows.count();

    const openFormButton = this.page.getByTestId(
      "open-create-print-request-form-button",
    );
    await openFormButton.scrollIntoViewIfNeeded();
    await openFormButton.click();

    const printRequestForm = this.page.getByTestId("print-request-form");
    await printRequestForm
      .getByTestId("print-request-form-file")
      .setInputFiles(FileUtil.loadFile(filename));
    await printRequestForm.getByTestId("print-request-form-submit").click();

    await expect(printRequestRows).toHaveCount(printRequestRowsCountBefore + 1);
    await this.closeToasts();
  }

  async printPrintRequest(index: number) {
    const printRequestsTable = this.page.getByTestId("print-requests-table");

    const printRequestRows =
      printRequestsTable.getByTestId("print-request-row");
    const printRequestRow = printRequestRows.nth(index);
    await printRequestRow.scrollIntoViewIfNeeded();

    const printButton = printRequestRow.getByTestId(
      "print-print-request-button",
    );
    await printButton.click();
  }

  async completePrintRequest(index: number) {
    const printRequestsTable = this.page.getByTestId("print-requests-table");

    const printRequestRows =
      printRequestsTable.getByTestId("print-request-row");
    const printRequestRow = printRequestRows.nth(index);
    await printRequestRow.scrollIntoViewIfNeeded();

    const completeButton = printRequestRow.getByTestId(
      "complete-print-request-button",
    );
    await completeButton.click();

    const statusCell = printRequestRow.getByTestId("print-request-status");
    await expect(statusCell).toHaveText(PrintRequestStatus.COMPLETED);
  }
}
