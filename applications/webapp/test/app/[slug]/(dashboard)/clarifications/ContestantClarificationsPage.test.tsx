import { act } from "@testing-library/react";

import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { ContestantClarificationsPage } from "@/app/[slug]/(dashboard)/clarifications/ContestantClarificationsPage";
import { Composition } from "@/config/composition";
import {
  MockClarificationResponseDTO,
  MockContestantDashboardResponseDTO,
  MockContestResponseDTO,
  MockProblemResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage",
  () => ({
    ClarificationsPage: jest.fn(),
  }),
);

describe("ContestantClarificationsPage", () => {
  it("should render common ClarificationsPage with correct data", async () => {
    const problems = [MockProblemResponseDTO(), MockProblemResponseDTO()];
    const clarifications = [
      MockClarificationResponseDTO(),
      MockClarificationResponseDTO(),
    ];
    const { store } = await renderWithProviders(
      <ContestantClarificationsPage />,
      {
        contestantDashboard: {
          problems,
          clarifications,
        },
      } as any,
    );

    expect(ClarificationsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        problems,
        clarifications,
        onCreate: expect.any(Function),
      }),
      undefined,
    );

    const onCreate = (ClarificationsPage as jest.Mock).mock.calls[0][0]
      .onCreate;
    const newClarification = MockClarificationResponseDTO();
    onCreate(newClarification);
    expect(store.getState().contestantDashboard.clarifications).toContainEqual(
      newClarification,
    );
  });

  it("loads the clarifications before the oldest one loaded", async () => {
    const dashboard = MockContestantDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockClarificationResponseDTO()];
    (Composition.clarificationReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(
      <ContestantClarificationsPage />,
      {
        contest,
        contestantDashboard: dashboard,
      },
    );
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.clarificationReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.clarifications),
    );
    expect(store.getState().contestantDashboard.clarifications).toContainEqual(
      page[0],
    );
    expect(store.getState().contestantDashboard.hasMore?.clarifications).toBe(
      false,
    );
  });
});
