import { screen } from "@testing-library/react";

import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { SpectatorLeaderboardPage } from "@/app/[slug]/(dashboard)/leaderboard/SpectatorLeaderboardPage";
import { MockSpectatorDashboardResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage",
  () => ({
    LeaderboardPage: jest.fn(),
  }),
);

describe("SpectatorLeaderboardPage", () => {
  it("passes spectator dashboard data to the shared page", async () => {
    const spectatorDashboard = MockSpectatorDashboardResponseDTO();

    await renderWithProviders(<SpectatorLeaderboardPage />, {
      spectatorDashboard: spectatorDashboard,
    });

    expect(LeaderboardPage).toHaveBeenCalledWith(
      {
        problems: spectatorDashboard.problems,
        leaderboard: spectatorDashboard.leaderboard,
      },
      undefined,
    );
  });
});
