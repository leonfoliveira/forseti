import { screen } from "@testing-library/react";

import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { AdminLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/AdminLeaderboardPage";
import { MockAdminDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage",
  () => ({
    LeaderboardPage: jest.fn(),
  }),
);

describe("AdminLeaderboardPage", () => {
  it("passes admin dashboard problems and leaderboard to its shared page", async () => {
    const adminDashboard = MockAdminDashboardResponseDTO();

    await renderWithProviders(<AdminLeaderboardPage />, {
      adminDashboard: adminDashboard,
    });

    expect(LeaderboardPage).toHaveBeenCalledWith(
      {
        problems: adminDashboard.problems,
        leaderboard: adminDashboard.leaderboard,
        frozenLeaderboard: adminDashboard.frozenLeaderboard,
      },
      undefined,
    );
  });
});
