import { expect, Page } from "playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Member } from "@/test/entity/Member";
import { Submission, SubmissionAnswer } from "@/test/entity/Submission";
import { FileUtil } from "@/test/util/FileUtil";

export class ActorOnSubmissionsPage extends Actor {
  constructor(page: Page, member: Member) {
    super(page, member);
  }

  async checkSubmissions(submissions: Submission[]) {
    const submissionsTable = this.page.getByTestId("submissions-table");

    const submissionRows = submissionsTable.getByTestId("submission-row");
    await expect(submissionRows).toHaveCount(submissions.length);

    for (let i = 0; i < submissions.length; i++) {
      const submissionRow = submissionRows.nth(i);
      const submission = submissions[i];
      await submissionRow.scrollIntoViewIfNeeded();

      const timestampCell = submissionRow.getByTestId("submission-timestamp");
      const memberCell = submissionRow.getByTestId("submission-member");
      const problemCell = submissionRow.getByTestId("submission-problem");
      const languageCell = submissionRow.getByTestId("submission-language");
      const answerCell = submissionRow.getByTestId("submission-answer");

      await expect(timestampCell).not.toBeEmpty();
      await expect(memberCell).toHaveText(submission.member.name);
      await expect(problemCell).toHaveText(submission.problem.letter);
      await expect(languageCell).toHaveText(submission.language);
      await expect(answerCell).toHaveText(submission.answer);
    }
  }

  async downloadSubmission(index: number) {
    const submissionsTable = this.page.getByTestId("submissions-table");

    const submissionRows = submissionsTable.getByTestId("submission-row");
    const submissionRow = submissionRows.nth(index);
    await submissionRow.scrollIntoViewIfNeeded();

    const actionsButton = submissionRow.getByTestId(
      "submission-actions-button",
    );
    await actionsButton.click();

    const downloadActionButton = this.page.getByTestId(
      "submissions-page-action-download",
    );
    const downloadPromise = this.page.waitForEvent("download");
    await downloadActionButton.click();
    const download = await downloadPromise;
    expect(await download.path()).toBeTruthy();
    // The menu closes only after the download finishes, which can be after the
    // browser receives the file; opening it again before would toggle it shut
    await expect(downloadActionButton).toBeHidden();
  }

  async resubmitSubmission(index: number, answer: SubmissionAnswer) {
    const submissionsTable = this.page.getByTestId("submissions-table");

    const submissionRows = submissionsTable.getByTestId("submission-row");
    const submissionRow = submissionRows.nth(index);
    await submissionRow.scrollIntoViewIfNeeded();

    const actionsButton = submissionRow.getByTestId(
      "submission-actions-button",
    );
    await actionsButton.click();

    const resubmitActionButton = this.page.getByTestId(
      "submissions-page-action-resubmit",
    );
    await resubmitActionButton.click();
    await this.confirmDialog();
    await this.closeToasts();

    const answerCell = submissionRow.getByTestId("submission-answer");
    await expect(answerCell).toHaveText(answer);
  }

  async resubmitAllSubmissions(submissions: Submission[]) {
    await this.page.getByTestId("submissions-page-resubmit-all").click();
    await this.confirmDialog();
    await this.closeToasts();

    await this.checkSubmissions(submissions);
  }

  async checkCannotResubmitAll() {
    await expect(this.page.getByTestId("submissions-table")).toBeVisible();
    await expect(
      this.page.getByTestId("submissions-page-resubmit-all"),
    ).toHaveCount(0);
  }

  async judgeSubmission(index: number, answer: SubmissionAnswer) {
    const submissionsTable = this.page.getByTestId("submissions-table");
    const submissionRows = submissionsTable.getByTestId("submission-row");
    const submissionRow = submissionRows.nth(index);
    await submissionRow.scrollIntoViewIfNeeded();

    const actionsButton = submissionRow.getByTestId(
      "submission-actions-button",
    );
    await actionsButton.click();

    const judgeActionButton = this.page.getByTestId(
      "submissions-page-action-judge",
    );
    await judgeActionButton.click();

    const formAnswer = this.page.getByTestId("submission-judge-form-answer");
    await formAnswer.selectOption(answer);
    await this.confirmDialog();
    await this.closeToasts();

    const answerCell = submissionRow.getByTestId("submission-answer");
    await expect(answerCell).toHaveText(answer);
  }

  async createPrintRequest(index: number) {
    const submissionsTable = this.page.getByTestId("submissions-table");

    const submissionRows = submissionsTable.getByTestId("submission-row");
    const submissionRow = submissionRows.nth(index);
    await submissionRow.scrollIntoViewIfNeeded();

    const actionsButton = submissionRow.getByTestId(
      "submission-actions-button",
    );
    await actionsButton.click();

    const createPrintRequestActionButton = this.page.getByTestId(
      "submissions-page-action-create-print-request",
    );
    await createPrintRequestActionButton.click();
    await this.confirmDialog();
    await this.closeToasts();
  }

  async checkCannotCreateSubmission() {
    await expect(this.page.getByTestId("pause-banner")).toBeVisible();
    await expect(this.page.getByTestId("submissions-table")).toBeVisible();
    await expect(this.page.getByTestId("open-create-form-button")).toHaveCount(
      0,
    );
  }

  async createSubmission(submission: Submission) {
    const submissionsTable = this.page.getByTestId("submissions-table");
    const submissionRowsBefore = submissionsTable.getByTestId("submission-row");
    const submissionRowsCountBefore = await submissionRowsBefore.count();

    const createSubmissionButton = this.page.getByTestId(
      "open-create-form-button",
    );
    await createSubmissionButton.scrollIntoViewIfNeeded();
    await createSubmissionButton.click();

    const submissionForm = this.page.getByTestId("submission-form");

    const problemSelect = submissionForm.getByTestId("submission-form-problem");
    const languageSelect = submissionForm.getByTestId(
      "submission-form-language",
    );
    const codeInput = submissionForm.getByTestId("submission-form-code");

    await problemSelect.selectOption({
      label: `${submission.problem.letter}. ${submission.problem.title}`,
    });
    await languageSelect.selectOption(submission.language);
    await codeInput.setInputFiles(FileUtil.loadFile(submission.code));

    const submitButton = submissionForm.getByTestId("submission-form-submit");
    await submitButton.click();

    await this.page.waitForFunction((expectedCount) => {
      const rows = document.querySelectorAll('[data-testid="submission-row"]');
      return rows.length >= expectedCount;
    }, submissionRowsCountBefore + 1);

    const submissionRowsAfter = submissionsTable.getByTestId("submission-row");
    await expect(submissionRowsAfter).toHaveCount(
      submissionRowsCountBefore + 1,
    );

    const newSubmissionRow = submissionRowsAfter.first();
    await newSubmissionRow.scrollIntoViewIfNeeded();

    const memberCell = newSubmissionRow.getByTestId("submission-member");
    const problemCell = newSubmissionRow.getByTestId("submission-problem");
    const languageCell = newSubmissionRow.getByTestId("submission-language");
    const statusCell = newSubmissionRow.getByTestId("submission-status");
    const answerCell = newSubmissionRow.getByTestId("submission-answer");

    await expect(memberCell).toHaveText(submission.member.name);
    await expect(problemCell).toHaveText(submission.problem.letter);
    await expect(languageCell).toHaveText(submission.language);
    await expect(statusCell).toHaveText(submission.status);
    await expect(answerCell).toHaveText(submission.answer);

    await this.closeToasts();
  }
}
