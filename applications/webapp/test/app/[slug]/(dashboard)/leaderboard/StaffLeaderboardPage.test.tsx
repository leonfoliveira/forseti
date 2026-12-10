import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { StaffLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/StaffLeaderboardPage";
import { MockStaffDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage",
  () => ({
    LeaderboardPage: jest.fn(),
  }),
);

describe("StaffLeaderboardPage", () => {
  it("passes staff dashboard data to the shared page", async () => {
    const staffDashboard = MockStaffDashboardResponseDTO();

    await renderWithProviders(<StaffLeaderboardPage />, {
      staffDashboard: staffDashboard,
    });

    expect(LeaderboardPage).toHaveBeenCalledWith(
      {
        members: staffDashboard.members,
        problems: staffDashboard.problems,
        leaderboard: staffDashboard.leaderboard,
        frozenLeaderboard: staffDashboard.frozenLeaderboard,
      },
      undefined,
    );
  });
});
