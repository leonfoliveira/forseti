import { fireEvent, screen } from "@testing-library/react";
import { act } from "@testing-library/react";

import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { StaffPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/StaffPrintRequestsPage";
import { Composition } from "@/config/composition";
import {
  MockContestResponseDTO,
  MockPrintRequestResponseDTO,
  MockStaffDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage",
  () => ({
    PrintRequestsPage: jest.fn(
      ({
        printRequests,
        canUpdate,
        onUpdate,
      }: {
        printRequests: any[];
        canUpdate: boolean;
        onUpdate: (req: any) => void;
      }) => (
        <div data-testid="print-requests-page">
          <span data-testid="can-update">{String(canUpdate)}</span>
          <span data-testid="requests-count">{printRequests.length}</span>
          <button
            data-testid="trigger-update-button"
            onClick={() => onUpdate({ ...printRequests[0], id: "updated-id" })}
          >
            Update
          </button>
        </div>
      ),
    ),
  }),
);

describe("StaffPrintRequestsPage", () => {
  it("should pass printRequests from store and canUpdate=true to PrintRequestsPage", async () => {
    const mockPrintRequest = MockPrintRequestResponseDTO();

    await renderWithProviders(<StaffPrintRequestsPage />, {
      staffDashboard: {
        printRequests: [mockPrintRequest],
      } as never,
    });

    expect(screen.getByTestId("print-requests-page")).toBeInTheDocument();
    expect(screen.getByTestId("can-update")).toHaveTextContent("true");
    expect(screen.getByTestId("requests-count")).toHaveTextContent("1");
  });

  it("should dispatch mergePrintRequest action when onUpdate is triggered", async () => {
    const mockPrintRequest = MockPrintRequestResponseDTO();

    const { store } = await renderWithProviders(<StaffPrintRequestsPage />, {
      staffDashboard: {
        printRequests: [mockPrintRequest],
      } as never,
    });

    fireEvent.click(screen.getByTestId("trigger-update-button"));

    expect(store.getState().staffDashboard.printRequests).toContainEqual({
      ...mockPrintRequest,
      id: "updated-id",
    });
  });

  it("loads the printRequests before the oldest one loaded", async () => {
    const dashboard = MockStaffDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockPrintRequestResponseDTO()];
    (Composition.printRequestReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(<StaffPrintRequestsPage />, {
      contest,
      staffDashboard: dashboard,
    });
    const props = (PrintRequestsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.printRequestReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.printRequests),
    );
    expect(store.getState().staffDashboard.printRequests).toContainEqual(
      page[0],
    );
    expect(store.getState().staffDashboard.hasMore?.printRequests).toBe(false);
  });
});
