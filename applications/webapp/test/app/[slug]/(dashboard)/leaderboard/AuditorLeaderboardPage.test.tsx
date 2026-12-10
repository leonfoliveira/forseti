
import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { AuditorLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/AuditorLeaderboardPage";
import { MockAuditorDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage",
  () => ({
    LeaderboardPage: jest.fn(),
  }),
);

describe("AuditorLeaderboardPage", () => {
  it("passes auditor dashboard data to the shared page", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorLeaderboardPage />, {
      auditorDashboard: auditorDashboard,
    });

    expect(LeaderboardPage).toHaveBeenCalledWith(
      {
        members: auditorDashboard.members,
        problems: auditorDashboard.problems,
        leaderboard: auditorDashboard.leaderboard,
        frozenLeaderboard: auditorDashboard.frozenLeaderboard,
      },
      undefined,
    );
  });
});
