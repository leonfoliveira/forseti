import { act } from "@testing-library/react";

import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { AdminClarificationsPage } from "@/app/[slug]/(dashboard)/clarifications/AdminClarificationsPage";
import { Composition } from "@/config/composition";
import {
  MockAdminDashboardResponseDTO,
  MockClarificationResponseDTO,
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

describe("AdminClarificationsPage", () => {
  it("should render common ClarificationsPage with correct data", async () => {
    const problems = [MockProblemResponseDTO(), MockProblemResponseDTO()];
    const clarifications = [
      MockClarificationResponseDTO(),
      MockClarificationResponseDTO(),
    ];
    const { store } = await renderWithProviders(<AdminClarificationsPage />, {
      adminDashboard: {
        problems,
        clarifications,
      },
    } as any);

    expect(ClarificationsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        problems,
        clarifications,
        onAnswer: expect.any(Function),
        onPublish: expect.any(Function),
      }),
      undefined,
    );

    const updatedClarification = MockClarificationResponseDTO();

    const onAnswer = (ClarificationsPage as jest.Mock).mock.calls[0][0]
      .onAnswer;
    onAnswer(updatedClarification);
    expect(store.getState().adminDashboard.clarifications).toContainEqual(
      updatedClarification,
    );

    const onPublish = (ClarificationsPage as jest.Mock).mock.calls[0][0]
      .onPublish;
    onPublish(updatedClarification);
    expect(store.getState().adminDashboard.clarifications).toContainEqual(
      updatedClarification,
    );
  });

  it("loads the clarifications before the oldest one loaded", async () => {
    const dashboard = MockAdminDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockClarificationResponseDTO()];
    (Composition.clarificationReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<AdminClarificationsPage />, {
      contest,
      adminDashboard: dashboard,
    });
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.clarificationReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.clarifications),
    );
    expect(store.getState().adminDashboard.clarifications).toContainEqual(
      page[0],
    );
    expect(store.getState().adminDashboard.hasMore?.clarifications).toBe(false);
  });
});
