import { screen } from "@testing-library/react";

import { BalloonsPage } from "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPage";
import {
  MockBalloonResponseDTO,
  MockMemberResponseDTO,
  MockProblemResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/balloons/BalloonsPageDeliverButton",
  () => ({
    BalloonsPageDeliverButton: () => <button data-testid="deliver-button" />,
  }),
);

describe("BalloonsPage", () => {
  const member = MockMemberResponseDTO({ name: "Team Rocket" });
  const otherMember = MockMemberResponseDTO({ name: "Team Aqua" });
  const problem = MockProblemResponseDTO({ letter: "C", color: "#ff0000" });
  const oldPending = MockBalloonResponseDTO({
    memberId: member.id,
    problemId: problem.id,
    submittedAt: "2026-01-01T12:00:00.000Z",
  });
  const newPending = MockBalloonResponseDTO({
    memberId: otherMember.id,
    problemId: problem.id,
    submittedAt: "2026-01-01T12:30:00.000Z",
  });
  const delivered = MockBalloonResponseDTO({
    memberId: member.id,
    problemId: problem.id,
    submittedAt: "2026-01-01T11:00:00.000Z",
    deliveredAt: "2026-01-01T11:05:00.000Z",
  });

  it("lists pending balloons first, oldest solution first, then the delivered ones", async () => {
    await renderWithProviders(
      <BalloonsPage
        members={[member, otherMember]}
        problems={[problem]}
        balloons={[newPending, delivered, oldPending]}
        onDeliver={jest.fn()}
      />,
    );

    const rows = screen.getAllByTestId("balloon-row");
    expect(rows).toHaveLength(3);
    expect(
      screen.getAllByTestId("balloon-contestant").map((it) => it.textContent),
    ).toEqual(["Team Rocket", "Team Aqua", "Team Rocket"]);
    expect(screen.getAllByTestId("balloon-problem")[0]).toHaveTextContent("C");
    const statuses = screen
      .getAllByTestId("balloon-status")
      .map((it) => it.textContent);
    expect(statuses).toEqual(["Pending", "Pending", "Delivered"]);
    expect(rows[2]).toHaveClass("opacity-50");
    expect(screen.getAllByTestId("deliver-button")).toHaveLength(2);
  });

  it("shows the queue read-only without onDeliver", async () => {
    await renderWithProviders(
      <BalloonsPage
        members={[member]}
        problems={[problem]}
        balloons={[oldPending]}
      />,
    );

    expect(screen.getAllByTestId("balloon-row")).toHaveLength(1);
    expect(screen.queryByTestId("deliver-button")).not.toBeInTheDocument();
  });

  it("tells when there are no balloons", async () => {
    await renderWithProviders(
      <BalloonsPage members={[]} problems={[]} balloons={[]} />,
    );

    expect(screen.getByTestId("balloons-empty")).toBeInTheDocument();
  });
});
