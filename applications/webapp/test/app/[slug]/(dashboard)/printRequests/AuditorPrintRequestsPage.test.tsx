import { act } from "@testing-library/react";

import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { AuditorPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/AuditorPrintRequestsPage";
import { Composition } from "@/config/composition";
import {
  MockAuditorDashboardResponseDTO,
  MockContestResponseDTO,
  MockPrintRequestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage",
  () => ({
    PrintRequestsPage: jest.fn(),
  }),
);

describe("AuditorPrintRequestsPage", () => {
  it("renders print requests without create or update actions", async () => {
    const auditorDashboard = MockAuditorDashboardResponseDTO();

    await renderWithProviders(<AuditorPrintRequestsPage />, {
      auditorDashboard,
    });

    expect(PrintRequestsPage).toHaveBeenCalledWith(
      {
        members: auditorDashboard.members,
        printRequests: auditorDashboard.printRequests,
        hasMore: undefined,
        onLoadMore: expect.any(Function),
      },
      undefined,
    );
  });

  it("loads the printRequests before the oldest one loaded", async () => {
    const dashboard = MockAuditorDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockPrintRequestResponseDTO()];
    (Composition.printRequestReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<AuditorPrintRequestsPage />, {
      contest,
      auditorDashboard: dashboard,
    });
    const props = (PrintRequestsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.printRequestReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.printRequests),
    );
    expect(store.getState().auditorDashboard.printRequests).toContainEqual(
      page[0],
    );
    expect(store.getState().auditorDashboard.hasMore?.printRequests).toBe(
      false,
    );
  });
});
