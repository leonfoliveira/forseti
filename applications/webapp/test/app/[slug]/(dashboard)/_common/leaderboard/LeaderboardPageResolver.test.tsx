import { fireEvent, screen } from "@testing-library/react";

import { LeaderboardPageResolver } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPageResolver";
import {
  MockLeaderboardResponseDTO,
  MockMemberResponseDTO,
  MockProblemResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("LeaderboardPageResolver", () => {
  const problems = [MockProblemResponseDTO()];
  const members = [
    MockMemberResponseDTO({ id: "member-1", name: "Member 1" }),
    MockMemberResponseDTO({ id: "member-2", name: "Member 2" }),
  ];
  const leaderboard = MockLeaderboardResponseDTO({
    rows: [
      {
        ...MockLeaderboardResponseDTO().rows[0],
        memberId: "member-1",
        score: 0,
      },
      {
        ...MockLeaderboardResponseDTO().rows[0],
        memberId: "member-2",
        score: 1,
      },
    ],
  });
  const frozenLeaderboard = MockLeaderboardResponseDTO({
    rows: [
      {
        ...MockLeaderboardResponseDTO().rows[0],
        memberId: "member-1",
        score: 0,
      },
      {
        ...MockLeaderboardResponseDTO().rows[0],
        memberId: "member-2",
        score: 0,
      },
    ],
  });

  it("renders the frozen leaderboard on start up", async () => {
    const onClose = jest.fn();
    await renderWithProviders(
      <LeaderboardPageResolver
        members={members}
        problems={problems}
        leaderboard={leaderboard}
        frozenLeaderboard={frozenLeaderboard}
        onClose={onClose}
      />,
    );

    expect(screen.getAllByTestId("revealer-member-name")[0]).toHaveTextContent(
      "Member 1",
    );
    expect(screen.getAllByTestId("revealer-member-name")[1]).toHaveTextContent(
      "Member 2",
    );
    expect(screen.getAllByTestId("revealer-member-score")[0]).toHaveTextContent(
      "0",
    );
    expect(screen.getAllByTestId("revealer-member-score")[1]).toHaveTextContent(
      "0",
    );
    expect(screen.getAllByTestId("revealer-member-row")[0]).not.toHaveClass(
      "bg-warning/15",
    );
    expect(screen.getAllByTestId("revealer-member-row")[0]).not.toHaveClass(
      "bg-success/15",
    );
    expect(screen.getAllByTestId("revealer-member-row")[1]).toHaveClass(
      "bg-warning/15",
    );
    expect(screen.getAllByTestId("revealer-member-row")[1]).not.toHaveClass(
      "bg-success/15",
    );
  });

  it("selects, commits and rolls back correctly", async () => {
    const onClose = jest.fn();
    await renderWithProviders(
      <LeaderboardPageResolver
        members={members}
        problems={problems}
        leaderboard={leaderboard}
        frozenLeaderboard={frozenLeaderboard}
        onClose={onClose}
      />,
    );

    expect(screen.getAllByTestId("revealer-member-name")[0]).toHaveTextContent(
      "Member 1",
    );
    expect(screen.getAllByTestId("revealer-member-name")[1]).toHaveTextContent(
      "Member 2",
    );

    fireEvent.click(screen.getByTestId("next-button"));

    expect(screen.getAllByTestId("revealer-member-name")[0]).toHaveTextContent(
      "Member 2",
    );
    expect(screen.getAllByTestId("revealer-member-name")[1]).toHaveTextContent(
      "Member 1",
    );
    expect(screen.getAllByTestId("revealer-member-row")[0]).toHaveClass(
      "bg-success/15",
    );

    fireEvent.keyDown(window, {
      key: "ArrowUp",
      code: "ArrowUp",
      charCode: 38,
    });
    expect(screen.getAllByTestId("revealer-member-row")[1]).toHaveClass(
      "bg-warning/15",
    );

    fireEvent.click(screen.getByTestId("previous-button"));
    expect(screen.getAllByTestId("revealer-member-row")[1]).not.toHaveClass(
      "bg-warning/15",
    );

    fireEvent.keyDown(window, {
      key: "ArrowDown",
      code: "ArrowDown",
      charCode: 40,
    });
    expect(screen.getAllByTestId("revealer-member-name")[0]).toHaveTextContent(
      "Member 1",
    );
    expect(screen.getAllByTestId("revealer-member-name")[1]).toHaveTextContent(
      "Member 2",
    );
    expect(screen.getAllByTestId("revealer-member-row")[1]).toHaveClass(
      "bg-warning/15",
    );
  });
});
