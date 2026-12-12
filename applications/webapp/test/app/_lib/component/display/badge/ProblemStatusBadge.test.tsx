import { screen } from "@testing-library/react";

import { ProblemStatusBadge } from "@/app/_lib/component/display/badge/ProblemStatusBadge";
import { MockContestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("ProblemStatusBadge", () => {
  it("shows accepted solve time", async () => {
    await renderWithProviders(
      <ProblemStatusBadge
        isAccepted
        wrongSubmissions={0}
        judgingSubmissions={0}
        acceptedAt="2026-01-01T00:30:00Z"
      />,
    );
    expect(screen.getByTestId("badge-accepted")).toHaveTextContent("30");
  });

  it("shows accepted solve time and wrong submission count", async () => {
    await renderWithProviders(
      <ProblemStatusBadge
        isAccepted
        wrongSubmissions={2}
        judgingSubmissions={0}
        acceptedAt="2026-01-01T00:30:00Z"
      />,
    );
    expect(screen.getByTestId("badge-accepted")).toHaveTextContent("30 +2");
  });

  it("shows wrong submission count and judging submissions", async () => {
    await renderWithProviders(
      <ProblemStatusBadge
        isAccepted={false}
        wrongSubmissions={2}
        judgingSubmissions={1}
        acceptedAt="2026-01-01T00:30:00Z"
      />,
    );
    expect(screen.getByTestId("badge-refused-judging")).toHaveTextContent(
      "+2 (1)",
    );
  });

  it("shows wrong attempts only when there is no accepted result", async () => {
    await renderWithProviders(
      <ProblemStatusBadge
        isAccepted={false}
        wrongSubmissions={3}
        judgingSubmissions={0}
      />,
    );
    expect(screen.getByTestId("badge-refused")).toHaveTextContent("+3");
  });

  it("shows judging submissions only when there is no accepted result", async () => {
    await renderWithProviders(
      <ProblemStatusBadge
        isAccepted={false}
        wrongSubmissions={0}
        judgingSubmissions={2}
      />,
    );
    expect(screen.getByTestId("badge-judging")).toHaveTextContent("(2)");
  });

  it("renders no badge when there are no submissions", async () => {
    await renderWithProviders(
      <ProblemStatusBadge
        isAccepted={false}
        wrongSubmissions={0}
        judgingSubmissions={0}
      />,
    );
    expect(screen.queryByTestId("badge-accepted")).toBeNull();
    expect(screen.queryByTestId("badge-refused")).toBeNull();
    expect(screen.queryByTestId("badge-refused-judging")).toBeNull();
    expect(screen.queryByTestId("badge-judging")).toBeNull();
  });

  it.each([
    [
      { isAccepted: true, wrongSubmissions: 2, judgingSubmissions: 0 },
      "Solved at minute 30, wrong attempts: 2",
    ],
    [
      { isAccepted: false, wrongSubmissions: 3, judgingSubmissions: 0 },
      "Not solved, wrong attempts: 3",
    ],
    [
      { isAccepted: false, wrongSubmissions: 1, judgingSubmissions: 2 },
      "Not solved, wrong attempts: 1, being judged: 2",
    ],
    [
      { isAccepted: false, wrongSubmissions: 0, judgingSubmissions: 2 },
      "Attempts being judged: 2",
    ],
  ])("describes %o in words for screen readers", async (cell, text) => {
    await renderWithProviders(
      <ProblemStatusBadge
        {...cell}
        acceptedAt={
          cell.isAccepted
            ? new Date(
                new Date(MockContestResponseDTO().startAt).getTime() +
                  30 * 60 * 1000,
              ).toISOString()
            : undefined
        }
      />,
    );

    expect(screen.getByText(text)).toHaveClass("sr-only");
    expect(screen.getByTestId("problem-status-value")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });
});
