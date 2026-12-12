import { act } from "@testing-library/react";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { SpectatorSubmissionsPage } from "@/app/[slug]/(dashboard)/submissions/SpectatorSubmissionsPage";
import { Composition } from "@/config/composition";
import {
  MockContestResponseDTO,
  MockSpectatorDashboardResponseDTO,
  MockSubmissionResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage",
  () => ({
    SubmissionsPage: jest.fn(),
  }),
);

describe("SpectatorSubmissionsPage", () => {
  it("passes spectator submission and problem data to the shared view", async () => {
    const spectatorDashboard = MockSpectatorDashboardResponseDTO();

    await renderWithProviders(<SpectatorSubmissionsPage />, {
      spectatorDashboard,
    });

    expect(SubmissionsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        submissions: spectatorDashboard.submissions,
        problems: spectatorDashboard.problems,
      }),
      undefined,
    );
  });

  it("loads the submissions before the oldest one loaded", async () => {
    const dashboard = MockSpectatorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockSubmissionResponseDTO()];
    (Composition.submissionReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<SpectatorSubmissionsPage />, {
      contest,
      spectatorDashboard: dashboard,
    });
    const props = (SubmissionsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.submissionReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.submissions),
    );
    expect(store.getState().spectatorDashboard.submissions).toContainEqual(
      page[0],
    );
    expect(store.getState().spectatorDashboard.hasMore?.submissions).toBe(
      false,
    );
  });
});
