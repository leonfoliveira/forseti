import { fireEvent, screen } from "@testing-library/react";
import { act } from "@testing-library/react";

import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { ContestantPrintRequestsPage } from "@/app/[slug]/(dashboard)/printRequests/ContestantPrintRequestsPage";
import { Composition } from "@/config/composition";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import {
  MockContestantDashboardResponseDTO,
  MockContestResponseDTO,
  MockPrintRequestResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

const mockCreatedPrintRequest = MockPrintRequestResponseDTO();

jest.mock(
  "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage",
  () => ({
    PrintRequestsPage: jest.fn(
      ({
        printRequests,
        canUpdate,
        onCreate,
      }: {
        printRequests: PrintRequestResponseDTO[];
        canUpdate: boolean;
        onCreate: (printRequest: PrintRequestResponseDTO) => void;
      }) => (
        <div data-testid="print-requests-page">
          <span data-testid="can-update">{String(canUpdate)}</span>
          <span data-testid="requests-count">{printRequests.length}</span>
          <button
            data-testid="create"
            onClick={() => onCreate(mockCreatedPrintRequest)}
          />
        </div>
      ),
    ),
  }),
);

describe("ContestantPrintRequestsPage", () => {
  it("should pass printRequests from store without update permission", async () => {
    const mockPrintRequest = MockPrintRequestResponseDTO();

    await renderWithProviders(<ContestantPrintRequestsPage />, {
      contestantDashboard: {
        printRequests: [mockPrintRequest],
      } as never,
    });

    expect(screen.getByTestId("print-requests-page")).toBeInTheDocument();
    expect(screen.getByTestId("can-update")).toHaveTextContent("undefined");
    expect(screen.getByTestId("requests-count")).toHaveTextContent("1");
  });

  it("should merge created print requests into the store", async () => {
    const { store } = await renderWithProviders(
      <ContestantPrintRequestsPage />,
      {
        contestantDashboard: {
          printRequests: [],
        } as never,
      },
    );

    fireEvent.click(screen.getByTestId("create"));

    expect(store.getState().contestantDashboard.printRequests).toEqual([
      mockCreatedPrintRequest,
    ]);
  });

  it("loads the printRequests before the oldest one loaded", async () => {
    const dashboard = MockContestantDashboardResponseDTO();
    const contest = MockContestResponseDTO();
    const page = [MockPrintRequestResponseDTO()];
    (Composition.printRequestReader.list as jest.Mock).mockResolvedValue(page);

    const { store } = await renderWithProviders(
      <ContestantPrintRequestsPage />,
      {
        contest,
        contestantDashboard: dashboard,
      },
    );
    const props = (PrintRequestsPage as jest.Mock).mock.calls.at(-1)[0];
    await act(() => props.onLoadMore());

    expect(Composition.printRequestReader.list).toHaveBeenCalledWith(
      contest.id,
      PaginationUtil.oldestId(dashboard.printRequests),
    );
    expect(store.getState().contestantDashboard.printRequests).toContainEqual(
      page[0],
    );
    expect(store.getState().contestantDashboard.hasMore?.printRequests).toBe(
      false,
    );
  });
});
