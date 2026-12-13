import { expect, Page } from "@playwright/test";

import { Contest, ContestStatus } from "@/test/entity/Contest";
import { Member } from "@/test/entity/Member";
import { ApiAdapter } from "@/test/util/ApiAdapter";

export class Actor {
  constructor(
    protected readonly page: Page,
    public readonly member: Member,
  ) {}

  private apiAdapter = new ApiAdapter();

  async createContest(contest: Contest): Promise<string> {
    return this.apiAdapter.createContest(contest);
  }

  async signIn(contest: Contest) {
    await this.page.goto(`/${contest.slug}/sign-in`);

    const signInForm = this.page.getByTestId("sign-in-form");
    await signInForm.scrollIntoViewIfNeeded();

    const loginInput = signInForm.getByLabel("Login");
    const passwordInput = signInForm.getByLabel("Password");
    const signInButton = signInForm.getByTestId("sign-in");
    const enterSpectatorButton = signInForm.getByTestId("enter-spectator");

    await loginInput.fill(this.member.login);
    await passwordInput.fill(this.member.password);
    await expect(enterSpectatorButton).toBeEnabled();

    await signInButton.click();
    await expect(this.page).toHaveURL(
      new RegExp(`/${contest.slug}/leaderboard/?$`),
    );

    await this.waitForDashboard();
  }

  /**
   * Waits until the dashboard receives live updates, or shows the wait page of
   * a contest that has not started (which has no live updates).
   */
  async waitForDashboard() {
    const connected = this.page.locator(
      '[data-testid="listener-status"][data-status="CONNECTED"]',
    );
    const waitPage = this.page.getByTestId("wait-page");
    await expect(connected.or(waitPage).first()).toBeAttached();
  }

  async signOut(contest: Contest) {
    const header = this.page.getByTestId("header");
    await header.scrollIntoViewIfNeeded();

    const signOutButton = header.getByTestId("sign-out").last();
    await expect(signOutButton).toBeVisible();
    await signOutButton.click();

    await expect(this.page).toHaveURL(
      new RegExp(`/${contest.slug}/sign-in/?$`),
    );
  }

  async navigateToLeaderboard(contest: Contest) {
    await this.navigate(contest, "leaderboard");
    const { ActorOnLeaderboardPage } =
      require("@/test/actor/ActorOnLeaderboardPage") as typeof import("@/test/actor/ActorOnLeaderboardPage");
    return new ActorOnLeaderboardPage(this.page, this.member);
  }

  async navigateToProblems(contest: Contest) {
    await this.navigate(contest, "problems");
    const { ActorOnProblemsPage } =
      require("@/test/actor/ActorOnProblemsPage") as typeof import("@/test/actor/ActorOnProblemsPage");
    return new ActorOnProblemsPage(this.page, this.member);
  }

  async navigateToSubmissions(contest: Contest) {
    await this.navigate(contest, "submissions");
    const { ActorOnSubmissionsPage } =
      require("@/test/actor/ActorOnSubmissionsPage") as typeof import("@/test/actor/ActorOnSubmissionsPage");
    return new ActorOnSubmissionsPage(this.page, this.member);
  }

  async navigateToAnnouncements(contest: Contest) {
    await this.navigate(contest, "announcements");
    const { ActorOnAnnouncementsPage } =
      require("@/test/actor/ActorOnAnnouncementsPage") as typeof import("@/test/actor/ActorOnAnnouncementsPage");
    return new ActorOnAnnouncementsPage(this.page, this.member);
  }

  async navigateToClarificationsPage(contest: Contest) {
    await this.navigate(contest, "clarifications");
    const { ActorOnClarificationsPage } =
      require("@/test/actor/ActorOnClarificationsPage") as typeof import("@/test/actor/ActorOnClarificationsPage");
    return new ActorOnClarificationsPage(this.page, this.member);
  }

  async navigateToPrintRequestsPage(contest: Contest) {
    await this.navigate(contest, "print-requests");
    const { ActorOnPrintRequestsPage } =
      require("@/test/actor/ActorOnPrintRequestsPage") as typeof import("@/test/actor/ActorOnPrintRequestsPage");
    return new ActorOnPrintRequestsPage(this.page, this.member);
  }

  async navigateToBalloonsPage(contest: Contest) {
    await this.navigate(contest, "balloons");
    const { ActorOnBalloonsPage } =
      require("@/test/actor/ActorOnBalloonsPage") as typeof import("@/test/actor/ActorOnBalloonsPage");
    return new ActorOnBalloonsPage(this.page, this.member);
  }

  async navigateToSettings(contest: Contest) {
    await this.navigate(contest, "settings");
    const { ActorOnSettingsPage } =
      require("@/test/actor/ActorOnSettingsPage") as typeof import("@/test/actor/ActorOnSettingsPage");
    return new ActorOnSettingsPage(this.page, this.member);
  }

  async navigateToAbout(contest: Contest) {
    await this.navigate(contest, "about");
    const { ActorOnAboutPage } =
      require("@/test/actor/ActorOnAboutPage") as typeof import("@/test/actor/ActorOnAboutPage");
    return new ActorOnAboutPage(this.page, this.member);
  }

  private async navigate(contest: Contest, tab: string) {
    const dashboardPage = this.page.getByTestId("dashboard-tabs");
    const tabButton = dashboardPage.getByTestId(`tab-${tab}`);
    await tabButton.scrollIntoViewIfNeeded();

    await tabButton.click();
    await expect(this.page).toHaveURL(new RegExp(`/${contest.slug}/${tab}/?$`));
    await this.waitForDashboard();
  }

  async checkWaitPage() {
    const waitPage = this.page.getByTestId("wait-page");
    await waitPage.scrollIntoViewIfNeeded();
    await expect(waitPage).toBeVisible();
  }

  async checkHeader(contest: Contest) {
    const header = this.page.getByTestId("header");
    await header.scrollIntoViewIfNeeded();

    const title = header.getByTestId("title");
    const status = header.getByTestId("status");
    const countdown = header.getByTestId("countdown-clock");
    const themeToggle = header.getByTestId("theme-toggle").last();
    const memberName = header.getByTestId("member-name").last();
    const memberType = header.getByTestId("member-type").last();
    const signOutButton = header.getByTestId("sign-out").last();

    await expect(countdown).toBeVisible({
      visible:
        contest.status === ContestStatus.NOT_STARTED ||
        contest.status === ContestStatus.IN_PROGRESS,
    });
    await expect(themeToggle).toBeVisible();
    await expect(signOutButton).toBeVisible({
      visible: !this.page.url().includes("/sign-in"),
    });

    await expect(title).toHaveText(contest.title);
    await expect(status).toHaveText(contest.status);
    await expect(memberName).toHaveText(this.member.name);
    await expect(memberType).toHaveText(this.member.type);
  }

  async toggleTheme() {
    const header = this.page.getByTestId("header");

    const themeToggle = header.getByTestId("theme-toggle").last();

    const currentTheme = await this.page.evaluate(
      () => document.documentElement.className,
    );
    await themeToggle.click();
    await expect(this.page.locator("html")).toContainClass(
      currentTheme === "dark" ? "light" : "dark",
    );
  }

  async confirmDialog() {
    const confirmButton = this.page.getByTestId(
      "confirmation-dialog-confirm-button",
    );
    await expect(confirmButton).toBeVisible();
    await confirmButton.click();
    await expect(confirmButton).not.toBeVisible();
  }

  async closeToasts() {
    const toasts = this.page.getByTestId("toast");
    // Toasts animate in and may close by themselves while being clicked, so a
    // click can miss: retry until none is left instead of clicking each once.
    await expect(async () => {
      const count = await toasts.count();
      for (let i = 0; i < count; i++) {
        await toasts
          .first()
          .getByLabel("Close toast")
          .click({ force: true, timeout: 1_000 })
          .catch(() => undefined);
      }
      await expect(toasts).toHaveCount(0, { timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
  }
}
