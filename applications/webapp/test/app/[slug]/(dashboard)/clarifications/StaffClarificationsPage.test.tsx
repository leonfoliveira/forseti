import { act } from "@testing-library/react";

import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { StaffClarificationsPage } from "@/app/[slug]/(dashboard)/clarifications/StaffClarificationsPage";
import { Composition } from "@/config/composition";
import {
  MockClarificationResponseDTO,
  MockContestResponseDTO,
  MockProblemResponseDTO,
  MockStaffDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage",
  () => ({
    ClarificationsPage: jest.fn(),
  }),
);

describe("StaffClarificationsPage", () => {
  it("should render common ClarificationsPage with correct data", async () => {
    const problems = [MockProblemResponseDTO(), MockProblemResponseDTO()];
    const clarifications = [
      MockClarificationResponseDTO(),
      MockClarificationResponseDTO(),
    ];
    await renderWithProviders(<StaffClarificationsPage />, {
      staffDashboard: {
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
    const dashboard = MockStaffDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockClarificationResponseDTO()];
    (Composition.clarificationReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<StaffClarificationsPage />, {
      contest,
      staffDashboard: dashboard,
    });
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.clarificationReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.clarifications),
    );
    expect(store.getState().staffDashboard.clarifications).toContainEqual(
      page[0],
    );
    expect(store.getState().staffDashboard.hasMore?.clarifications).toBe(false);
  });
});
