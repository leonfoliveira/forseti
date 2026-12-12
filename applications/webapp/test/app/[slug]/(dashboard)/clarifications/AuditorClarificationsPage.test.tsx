import { act } from "@testing-library/react";

import { ClarificationsPage } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage";
import { AuditorClarificationsPage } from "@/app/[slug]/(dashboard)/clarifications/AuditorClarificationsPage";
import { Composition } from "@/config/composition";
import {
  MockAuditorDashboardResponseDTO,
  MockClarificationResponseDTO,
  MockContestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPage",
  () => ({
    ClarificationsPage: jest.fn(),
  }),
);

describe("AuditorClarificationsPage", () => {
  it("renders all clarifications without answer, publish or create actions", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorClarificationsPage />, {
      auditorDashboard,
    });

    expect(ClarificationsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        members: auditorDashboard.members,
        problems: auditorDashboard.problems,
        clarifications: auditorDashboard.clarifications,
      }),
      undefined,
    );
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    expect(props.onCreate).toBeUndefined();
    expect(props.onAnswer).toBeUndefined();
    expect(props.onPublish).toBeUndefined();
  });

  it("loads the clarifications before the oldest one loaded", async () => {
    const dashboard = MockAuditorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockClarificationResponseDTO()];
    (Composition.clarificationReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<AuditorClarificationsPage />, {
      contest,
      auditorDashboard: dashboard,
    });
    const props = (ClarificationsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.clarificationReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.clarifications),
    );
    expect(store.getState().auditorDashboard.clarifications).toContainEqual(
      page[0],
    );
    expect(store.getState().auditorDashboard.hasMore?.clarifications).toBe(
      false,
    );
  });
});
