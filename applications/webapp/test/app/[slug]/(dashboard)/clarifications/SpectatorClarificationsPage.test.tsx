import { act } from "@testing-library/react";

import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { SpectatorClarificationsPage } from "@/app/[slug]/(dashboard)/clarifications/SpectatorClarificationsPage";
import { Composition } from "@/config/composition";
import {
  MockClarificationResponseDTO,
  MockContestResponseDTO,
  MockProblemResponseDTO,
  MockSpectatorDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage",
  () => ({
    ClarificationsPage: jest.fn(),
  }),
);

describe("SpectatorClarificationsPage", () => {
  it("should render common ClarificationsPage with correct data", async () => {
    const problems = [MockProblemResponseDTO(), MockProblemResponseDTO()];
    const clarifications = [
      MockClarificationResponseDTO(),
      MockClarificationResponseDTO(),
    ];
    await renderWithProviders(<SpectatorClarificationsPage />, {
      spectatorDashboard: {
        problems,
        clarifications,
      },
    } as any);

    expect(ClarificationsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        problems,
        clarifications,
      }),
      undefined,
    );
  });

  it("loads the clarifications before the oldest one loaded", async () => {
    const dashboard = MockSpectatorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockClarificationResponseDTO()];
    (Composition.clarificationReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(
      <SpectatorClarificationsPage />,
      {
        contest,
        spectatorDashboard: dashboard,
      },
    );
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.clarificationReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.clarifications),
    );
    expect(store.getState().spectatorDashboard.clarifications).toContainEqual(
      page[0],
    );
    expect(store.getState().spectatorDashboard.hasMore?.clarifications).toBe(
      false,
    );
  });
});
