import { act } from "@testing-library/react";

import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import { AuditorBalloonsPage } from "@/app/[slug]/(dashboard)/balloons/AuditorBalloonsPage";
import { Composition } from "@/config/composition";
import {
  MockAuditorDashboardResponseDTO,
  MockBalloonResponseDTO,
  MockContestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock("@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage", () => ({
  BalloonsPage: jest.fn(() => <div data-testid="balloons-page" />),
}));

describe("AuditorBalloonsPage", () => {
  const props = () => (BalloonsPage as jest.Mock).mock.calls.at(-1)[0];

  it("passes the balloon queue of the dashboard", async () => {
    const dashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorBalloonsPage />, {
      auditorDashboard: dashboard,
    });

    expect(props().balloons).toEqual(dashboard.balloons);
    expect(props().members).toEqual(dashboard.members);
    expect(props().problems).toEqual(dashboard.problems);
  });

  it("loads the balloons before the oldest one loaded", async () => {
    const dashboard = MockAuditorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockBalloonResponseDTO()];
    (Composition.balloonReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<AuditorBalloonsPage />, {
      contest,
      auditorDashboard: dashboard,
    });
    await act(() => props().onLoadMore());

    expect(Composition.balloonReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.balloons),
    );
    expect(store.getState().auditorDashboard.balloons).toContainEqual(page[0]);
    expect(store.getState().auditorDashboard.hasMore?.balloons).toBe(false);
  });

  it("shows the queue read-only", async () => {
    await renderWithProviders(<AuditorBalloonsPage />, {
      auditorDashboard: MockAuditorDashboardResponseDTO(),
    });

    expect(props().onDeliver).toBeUndefined();
  });
});
