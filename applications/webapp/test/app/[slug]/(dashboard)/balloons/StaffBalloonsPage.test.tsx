import { act } from "@testing-library/react";

import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import { StaffBalloonsPage } from "@/app/[slug]/(dashboard)/balloons/StaffBalloonsPage";
import { Composition } from "@/config/composition";
import {
  MockBalloonResponseDTO,
  MockContestResponseDTO,
  MockStaffDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock("@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage", () => ({
  BalloonsPage: jest.fn(() => <div data-testid="balloons-page" />),
}));

describe("StaffBalloonsPage", () => {
  const props = () => (BalloonsPage as jest.Mock).mock.calls.at(-1)[0];

  it("passes the balloon queue of the dashboard", async () => {
    const dashboard = MockStaffDashboardResponseDTO();

    await renderWithProviders(<StaffBalloonsPage />, {
      staffDashboard: dashboard,
    });

    expect(props().balloons).toEqual(dashboard.balloons);
    expect(props().members).toEqual(dashboard.members);
    expect(props().problems).toEqual(dashboard.problems);
  });

  it("loads the balloons before the oldest one loaded", async () => {
    const dashboard = MockStaffDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockBalloonResponseDTO()];
    (Composition.balloonReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<StaffBalloonsPage />, {
      contest,
      staffDashboard: dashboard,
    });
    await act(() => props().onLoadMore());

    expect(Composition.balloonReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.balloons),
    );
    expect(store.getState().staffDashboard.balloons).toContainEqual(page[0]);
    expect(store.getState().staffDashboard.hasMore?.balloons).toBe(false);
  });

  it("merges a delivered balloon into the queue", async () => {
    const dashboard = MockStaffDashboardResponseDTO();
    const { store } = await renderWithProviders(<StaffBalloonsPage />, {
      staffDashboard: dashboard,
    });
    const delivered = {
      ...dashboard.balloons[0],
      deliveredAt: "2026-01-01T12:10:00.000Z",
      version: 2,
    };

    act(() => props().onDeliver(delivered));

    expect(store.getState().staffDashboard.balloons).toContainEqual(delivered);
  });
});
