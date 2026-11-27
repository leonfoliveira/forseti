import { screen } from "@testing-library/react";

import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { ContestantLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/ContestantLeaderboardPage";
import { MockContestantDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage",
  () => ({
    LeaderboardPage: jest.fn(),
  }),
);

describe("ContestantLeaderboardPage", () => {
  it("passes contestant dashboard data to the shared page", async () => {
    const contestantDashboard = MockContestantDashboardResponseDTO();

    await renderWithProviders(<ContestantLeaderboardPage />, {
      contestantDashboard: contestantDashboard,
    });

    expect(LeaderboardPage).toHaveBeenCalledWith(
      {
        problems: contestantDashboard.problems,
        leaderboard: contestantDashboard.leaderboard,
      },
      undefined,
    );
  });
});
