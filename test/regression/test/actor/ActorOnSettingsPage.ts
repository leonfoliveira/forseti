import { expect, Page } from "@playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Contest } from "@/test/entity/Contest";
import { Member } from "@/test/entity/Member";
import { Problem } from "@/test/entity/Problem";
import { DateUtil } from "@/test/util/DateUtil";
import { FileUtil } from "@/test/util/FileUtil";

export class ActorOnSettingsPage extends Actor {
  constructor(page: Page, member: Member) {
    super(page, member);
  }

  async openTab(tab: "contest" | "problems" | "members") {
    const tabTrigger = this.page.getByTestId(`settings-${tab}-tab-trigger`);
    await tabTrigger.click();
  }

  async fillContestForm(contest: Contest) {
    const settingsContestTab = this.page.getByTestId("settings-contest-tab");

    const slugInput = settingsContestTab.getByLabel("Slug");
    const titleInput = settingsContestTab.getByLabel("Title");
    const startAtInput = settingsContestTab.getByLabel("Start At");
    const endAtInput = settingsContestTab.getByLabel("End At");
    const languageCheckboxes = contest.languages.map((lang) =>
      settingsContestTab.getByLabel(lang),
    );
    const ipCIDRsInput = settingsContestTab.getByLabel("IP CIDRs (optional)");

    await slugInput.fill(contest.slug);
    await titleInput.fill(contest.title);
    await startAtInput.fill(DateUtil.toDatetimeLocal(contest.startAt));
    await endAtInput.fill(DateUtil.toDatetimeLocal(contest.endAt));
    for (const checkbox of languageCheckboxes) {
      await checkbox.check();
    }
    await ipCIDRsInput.fill(contest.ipCIDRs);
  }

  async fillProblemForm(problem: Problem) {
    const settingsProblemsTab = this.page.getByTestId("settings-problems-tab");

    const problemItemsBefore = settingsProblemsTab.getByTestId("problem-item");
    const problemItemsBeforeCount = await problemItemsBefore.count();

    const addProblemButton =
      settingsProblemsTab.getByTestId("add-problem-button");
    await addProblemButton.scrollIntoViewIfNeeded();
    await addProblemButton.click();

    const problemItems = settingsProblemsTab.getByTestId("problem-item");
    await expect(problemItems).toHaveCount(problemItemsBeforeCount + 1);

    const lastProblemItem = problemItems.last();
    await lastProblemItem.scrollIntoViewIfNeeded();

    const titleInput = lastProblemItem.getByLabel("Title");
    const timeLimitInput = lastProblemItem.getByLabel("Time Limit (ms)");
    const memoryLimitInput = lastProblemItem.getByLabel("Memory Limit (MB)");
    const descriptionInput = lastProblemItem.getByLabel("Description (PDF)");
    const testCasesInput = lastProblemItem.getByLabel("Test Cases (ZIP)");

    await titleInput.fill(problem.title);
    await timeLimitInput.fill(problem.timeLimit.toString());
    await memoryLimitInput.fill(problem.memoryLimit.toString());
    await descriptionInput.setInputFiles(
      FileUtil.loadFile(problem.descriptionFile),
    );
    await testCasesInput.setInputFiles(
      FileUtil.loadFile(problem.testCasesFile),
    );
  }

  async fillMemberForm(member: Member) {
    const settingsMembersTab = this.page.getByTestId("settings-members-tab");
    await settingsMembersTab.scrollIntoViewIfNeeded();

    const memberRowsBefore = settingsMembersTab.getByTestId("member-row");
    const memberRowsBeforeCount = await memberRowsBefore.count();

    const addMemberButton = settingsMembersTab.getByTestId("add-member-button");
    await addMemberButton.scrollIntoViewIfNeeded();
    await addMemberButton.click();

    const memberRows = settingsMembersTab.getByTestId("member-row");
    await expect(memberRows).toHaveCount(memberRowsBeforeCount + 1);

    const lastMemberRow = memberRows.last();
    await lastMemberRow.scrollIntoViewIfNeeded();

    const nameInput = lastMemberRow.getByTestId("member-name");
    const typeSelect = lastMemberRow.getByTestId("member-type");
    const loginInput = lastMemberRow.getByTestId("member-login");
    const passwordInput = lastMemberRow.getByTestId("member-password");

    await nameInput.fill(member.name);
    await typeSelect.selectOption(member.type);
    await loginInput.fill(member.login);
    await passwordInput.fill(member.password);
  }

  async saveSettings() {
    const saveButton = this.page.getByTestId("save-settings-button");
    await saveButton.scrollIntoViewIfNeeded();
    await saveButton.click();
    await this.confirmDialog();

    const toasts = this.page.getByTestId("toast");
    const toastsCount = await toasts.count();
    for (let i = 0; i < toastsCount; i++) {
      const toast = toasts.nth(i);
      await toast.getByLabel("Close toast").click();
    }
  }

  async freeze() {
    const contestManagementActions = this.page.getByTestId(
      "contest-management-actions",
    );

    const freezeButton = contestManagementActions.getByTestId(
      "freeze-toggle-button",
    );
    await freezeButton.scrollIntoViewIfNeeded();
    await expect(freezeButton).toHaveText("Freeze");
    await freezeButton.click();
    await this.confirmDialog();
    await this.closeToasts();

    const freezeBanner = this.page.getByTestId("freeze-banner");
    await freezeBanner.scrollIntoViewIfNeeded();
    await expect(freezeBanner).toBeVisible();
  }

  async unfreeze() {
    const contestManagementActions = this.page.getByTestId(
      "contest-management-actions",
    );

    const unfreezeButton = contestManagementActions.getByTestId(
      "freeze-toggle-button",
    );
    await unfreezeButton.scrollIntoViewIfNeeded();
    await expect(unfreezeButton).toHaveText("Unfreeze");
    await unfreezeButton.click();
    await this.confirmDialog();
    await this.closeToasts();

    const freezeBanner = this.page.getByTestId("freeze-banner");
    await expect(freezeBanner).not.toBeVisible();
  }

  async pause() {
    const contestManagementActions = this.page.getByTestId(
      "contest-management-actions",
    );

    const pauseButton = contestManagementActions.getByTestId(
      "pause-toggle-button",
    );
    await pauseButton.scrollIntoViewIfNeeded();
    await expect(pauseButton).toHaveText("Pause");
    await pauseButton.click();
    await this.confirmDialog();
    await this.closeToasts();

    const pauseBanner = this.page.getByTestId("pause-banner");
    await pauseBanner.scrollIntoViewIfNeeded();
    await expect(pauseBanner).toBeVisible();
  }

  async resume() {
    const contestManagementActions = this.page.getByTestId(
      "contest-management-actions",
    );

    const resumeButton = contestManagementActions.getByTestId(
      "pause-toggle-button",
    );
    await resumeButton.scrollIntoViewIfNeeded();
    await expect(resumeButton).toHaveText("Resume");
    await resumeButton.click();
    await expect(this.page.getByTestId("resume-ended-warning")).toHaveCount(0);
    await this.confirmDialog();
    await this.closeToasts();

    const pauseBanner = this.page.getByTestId("pause-banner");
    await expect(pauseBanner).not.toBeVisible();
  }

  async forceStart() {
    const contestManagementActions = this.page.getByTestId(
      "contest-management-actions",
    );

    const forceStartButton = contestManagementActions.getByTestId(
      "force-toggle-button",
    );
    await forceStartButton.scrollIntoViewIfNeeded();
    await expect(forceStartButton).toHaveText("Force Start");
    await forceStartButton.click();
    await this.confirmDialog();
    await this.closeToasts();
  }

  async forceEnd() {
    const contestManagementActions = this.page.getByTestId(
      "contest-management-actions",
    );

    const forceEndButton = contestManagementActions.getByTestId(
      "force-toggle-button",
    );
    await forceEndButton.scrollIntoViewIfNeeded();
    await expect(forceEndButton).toHaveText("Force End");
    await forceEndButton.click();
    await this.confirmDialog();
    await this.closeToasts();
  }
}
