import { expect, test } from "@playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Contest, ContestStatus } from "@/test/entity/Contest";
import { Member, MemberType } from "@/test/entity/Member";
import { SubmissionLanguage } from "@/test/entity/Submission";
import { ApiAdapter } from "@/test/util/ApiAdapter";

const members: Record<string, Member> = {
  admin: {
    type: MemberType.ADMIN,
    name: "Admin",
    login: "admin",
    password: "admin",
  },
  judge: {
    type: MemberType.JUDGE,
    name: "Judge",
    login: "judge",
    password: "judge",
  },
  staff: {
    type: MemberType.STAFF,
    name: "Staff",
    login: "staff",
    password: "staff",
  },
  auditor: {
    type: MemberType.AUDITOR,
    name: "Auditor",
    login: "auditor",
    password: "auditor",
  },
  contestant: {
    type: MemberType.CONTESTANT,
    name: "Contestant",
    login: "contestant",
    password: "contestant",
  },
};

const COMMON_TABS = [
  "tab-leaderboard",
  "tab-problems",
  "tab-submissions",
  "tab-announcements",
  "tab-clarifications",
];

const expectedTabs: Record<string, string[]> = {
  admin: [
    ...COMMON_TABS,
    "tab-print-requests",
    "tab-balloons",
    "tab-settings",
    "tab-about",
  ],
  judge: [...COMMON_TABS, "tab-about"],
  staff: [...COMMON_TABS, "tab-print-requests", "tab-balloons", "tab-about"],
  auditor: [...COMMON_TABS, "tab-print-requests", "tab-balloons", "tab-about"],
  contestant: [...COMMON_TABS, "tab-print-requests", "tab-about"],
};

async function createStartedContest(): Promise<Contest> {
  const contest: Contest = {
    slug: `access-${Math.random().toString(36).substring(2, 12)}`,
    title: "Access Contest",
    status: ContestStatus.IN_PROGRESS,
    startAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    endAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    languages: [SubmissionLanguage.PYTHON_312],
    ipCIDRs: "",
  };
  await new ApiAdapter().createStartedContest(contest, Object.values(members));
  return contest;
}

test.describe("Role access", () => {
  for (const [role, member] of Object.entries(members)) {
    test(`${role} sees only the tabs of the role`, async ({ page }) => {
      const contest = await createStartedContest();
      const actor = new Actor(page, member);

      await actor.signIn(contest);

      const tabs = page
        .getByTestId("dashboard-tabs")
        .locator('[data-testid^="tab-"]');
      await expect(tabs).toHaveCount(expectedTabs[role].length);
      for (const [index, testId] of expectedTabs[role].entries()) {
        await expect(tabs.nth(index)).toHaveAttribute("data-testid", testId);
      }
    });
  }

  for (const role of ["judge", "staff", "auditor", "contestant"]) {
    test(`${role} cannot open the settings by URL`, async ({ page }) => {
      const contest = await createStartedContest();
      const actor = new Actor(page, members[role]);

      await actor.signIn(contest);
      await page.goto(`/${contest.slug}/settings`);

      await expect(page).toHaveURL(/\/error\/403\/?$/);
    });
  }

  test("auditor sees no write actions", async ({ page }) => {
    const contest = await createStartedContest();
    const actor = new Actor(page, members.auditor);

    await actor.signIn(contest);

    await actor.navigateToAnnouncements(contest);
    await expect(page.getByTestId("empty")).toBeVisible();
    await expect(page.getByTestId("open-create-form-button")).toHaveCount(0);

    await actor.navigateToSubmissions(contest);
    await expect(page.getByTestId("submissions-table")).toBeVisible();
    await expect(page.getByTestId("submissions-page-resubmit-all")).toHaveCount(
      0,
    );
  });
});
