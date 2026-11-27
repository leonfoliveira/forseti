import { screen } from "@testing-library/react";

import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { JudgeLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/JudgeLeaderboardPage";
import { MockJudgeDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage",
  () => ({
    LeaderboardPage: jest.fn(),
  }),
);

describe("JudgeLeaderboardPage", () => {
  it("passes judge dashboard data to the shared page", async () => {
    const judgeDashboard = MockJudgeDashboardResponseDTO();

    await renderWithProviders(<JudgeLeaderboardPage />, {
      judgeDashboard: judgeDashboard,
    });

    expect(LeaderboardPage).toHaveBeenCalledWith(
      {
        problems: judgeDashboard.problems,
        leaderboard: judgeDashboard.leaderboard,
        frozenLeaderboard: judgeDashboard.frozenLeaderboard,
      },
      undefined,
    );
  });
});
