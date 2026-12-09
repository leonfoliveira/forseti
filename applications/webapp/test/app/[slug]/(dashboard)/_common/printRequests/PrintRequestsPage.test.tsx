import { fireEvent, screen } from "@testing-library/react";

import { PrintRequestsPage } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPage";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { MockPrintRequestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPageActions",
  () => ({
    PrintRequestsPageActions: ({
      children,
      ...props
    }: {
      children: React.ReactNode;
      [key: string]: any;
    }) => <div {...props}>{children}</div>,
  }),
);

let mockContestStatus = ContestStatus.IN_PROGRESS;
jest.mock("@/app/_lib/hook/useContestStatusWatcher", () => ({
  useContestStatusWatcher: () => mockContestStatus,
}));
jest.mock(
  "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestsPageForm",
  () => ({
    PrintRequestsPageForm: () => <div data-testid="create-form" />,
  }),
);

describe("PrintRequestsPage", () => {
  beforeEach(() => {
    mockContestStatus = ContestStatus.IN_PROGRESS;
  });

  it("should not show the create button without onCreate", async () => {
    await renderWithProviders(<PrintRequestsPage printRequests={[]} />);

    expect(
      screen.queryByTestId("open-create-print-request-form-button"),
    ).not.toBeInTheDocument();
  });

  it("should open the create form when onCreate is given and the contest is in progress", async () => {
    await renderWithProviders(
      <PrintRequestsPage printRequests={[]} onCreate={jest.fn()} />,
    );

    fireEvent.click(
      screen.getByTestId("open-create-print-request-form-button"),
    );

    expect(screen.getByTestId("create-form")).toBeInTheDocument();
  });

  it("should not show the create button when the contest is not in progress", async () => {
    mockContestStatus = ContestStatus.ENDED;

    await renderWithProviders(
      <PrintRequestsPage printRequests={[]} onCreate={jest.fn()} />,
    );

    expect(
      screen.queryByTestId("open-create-print-request-form-button"),
    ).not.toBeInTheDocument();
  });

  it("should render correctly with canUpdate = false", async () => {
    const printRequests = [MockPrintRequestResponseDTO()];

    await renderWithProviders(
      <PrintRequestsPage printRequests={printRequests} canUpdate={false} />,
    );

    expect(screen.getByTestId("print-requests-table")).toBeInTheDocument();

    const rows = screen.getAllByTestId("print-request-row");
    expect(rows).toHaveLength(printRequests.length);
    expect(
      rows[0].getByTestId("print-request-timestamp"),
    ).not.toBeEmptyDOMElement();
    expect(rows[0].getByTestId("print-request-contestant")).toHaveTextContent(
      printRequests[0].member.name,
    );
    expect(rows[0].getByTestId("print-request-file")).toHaveTextContent(
      printRequests[0].attachment.filename,
    );
    expect(rows[0].getByTestId("print-request-status")).toHaveTextContent(
      "Pending",
    );
    expect(
      rows[0].queryByTestId("print-request-actions"),
    ).not.toBeInTheDocument();
  });

  it("should render correctly with canUpdate = true", async () => {
    const printRequests = [MockPrintRequestResponseDTO()];

    await renderWithProviders(
      <PrintRequestsPage
        printRequests={printRequests}
        canUpdate={true}
        onUpdate={jest.fn()}
      />,
    );

    expect(screen.getByTestId("print-requests-table")).toBeInTheDocument();

    const rows = screen.getAllByTestId("print-request-row");
    expect(rows).toHaveLength(printRequests.length);
    expect(
      rows[0].getByTestId("print-request-timestamp"),
    ).not.toBeEmptyDOMElement();
    expect(rows[0].getByTestId("print-request-contestant")).toHaveTextContent(
      printRequests[0].member.name,
    );
    expect(rows[0].getByTestId("print-request-file")).toHaveTextContent(
      printRequests[0].attachment.filename,
    );
    expect(rows[0].getByTestId("print-request-status")).toHaveTextContent(
      "Pending",
    );
    expect(rows[0].queryByTestId("print-request-actions")).toBeInTheDocument();
  });
});
