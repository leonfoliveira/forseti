import { act } from "@testing-library/react";

import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import { AdminBalloonsPage } from "@/app/[slug]/(dashboard)/balloons/AdminBalloonsPage";
import { Composition } from "@/config/composition";
import {
  MockAdminDashboardResponseDTO,
  MockBalloonResponseDTO,
  MockContestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock("@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage", () => ({
  BalloonsPage: jest.fn(() => <div data-testid="balloons-page" />),
}));

describe("AdminBalloonsPage", () => {
  const props = () => (BalloonsPage as jest.Mock).mock.calls.at(-1)[0];

  it("passes the balloon queue of the dashboard", async () => {
    const dashboard = MockAdminDashboardResponseDTO();

    await renderWithProviders(<AdminBalloonsPage />, {
      adminDashboard: dashboard,
    });

    expect(props().balloons).toEqual(dashboard.balloons);
    expect(props().members).toEqual(dashboard.members);
    expect(props().problems).toEqual(dashboard.problems);
  });

  it("loads the balloons before the oldest one loaded", async () => {
    const dashboard = MockAdminDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockBalloonResponseDTO()];
    (Composition.balloonReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<AdminBalloonsPage />, {
      contest,
      adminDashboard: dashboard,
    });
    await act(() => props().onLoadMore());

    expect(Composition.balloonReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.balloons),
    );
    expect(store.getState().adminDashboard.balloons).toContainEqual(page[0]);
    expect(store.getState().adminDashboard.hasMore?.balloons).toBe(false);
  });

  it("merges a delivered balloon into the queue", async () => {
    const dashboard = MockAdminDashboardResponseDTO();
    const { store } = await renderWithProviders(<AdminBalloonsPage />, {
      adminDashboard: dashboard,
    });
    const delivered = {
      ...dashboard.balloons[0],
      deliveredAt: "2026-01-01T12:10:00.000Z",
      version: 2,
    };

    act(() => props().onDeliver(delivered));

    expect(store.getState().adminDashboard.balloons).toContainEqual(delivered);
  });
});
