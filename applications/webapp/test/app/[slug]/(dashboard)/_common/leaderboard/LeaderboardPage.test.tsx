import { fireEvent, screen } from "@testing-library/react";

import { LeaderboardPage } from "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { expectNoA11yViolations } from "@/test/a11y/axe";
import { MockDate } from "@/test/mock/MockDate";
import {
  MockContestResponseDTO,
  MockLeaderboardResponseDTO,
  MockMemberResponseDTO,
  MockProblemResponseDTO,
  MockSessionResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/leaderboard/LeaderboardPageResolver",
  () => ({
    LeaderboardPageResolver: () => (
      <div data-testid="leaderboard-page-resolver" />
    ),
  }),
);

/**
 * Builds the dashboard members for the rows of the given leaderboards, as contestants named "Ada Lovelace".
 */
function membersOf(...leaderboards: LeaderboardResponseDTO[]) {
  return leaderboards
    .flatMap((it) => it.rows)
    .map((row) =>
      MockMemberResponseDTO({
        id: row.memberId,
        name: "Ada Lovelace",
        type: MemberType.CONTESTANT,
      }),
    );
}

describe("LeaderboardPage", () => {
  it("displays contestants, ranks, scores, and problem cells", async () => {
    const leaderboard = MockLeaderboardResponseDTO();
    const contest = MockContestResponseDTO();

    await renderWithProviders(
      <LeaderboardPage
        members={membersOf(leaderboard)}
        problems={[MockProblemResponseDTO()]}
        leaderboard={leaderboard}
      />,
      { session: MockSessionResponseDTO(), contest },
    );

    expect(screen.getByTestId("leaderboard-table")).toBeInTheDocument();
    expect(screen.getByTestId("member-rank")).toHaveTextContent("1");
    expect(screen.getByTestId("member-name")).toHaveTextContent("Ada Lovelace");
    expect(screen.getByTestId("member-score")).toHaveTextContent("0");
    expect(screen.getByTestId("member-penalty")).toHaveTextContent("0");
    expect(screen.getByTestId("member-problem")).toBeInTheDocument();
  });

  it("highlights the current user's row", async () => {
    const leaderboard = MockLeaderboardResponseDTO();
    const contest = MockContestResponseDTO();

    await renderWithProviders(
      <LeaderboardPage
        members={membersOf(leaderboard)}
        problems={[MockProblemResponseDTO()]}
        leaderboard={leaderboard}
      />,
      {
        session: MockSessionResponseDTO({
          member: {
            id: leaderboard.rows[0].memberId,
            name: "Ada Lovelace",
            type: MemberType.CONTESTANT,
          },
        }),
        contest,
      },
    );

    const memberRow = screen.getByTestId("leaderboard-member-row");
    expect(memberRow).toHaveClass("font-bold");
  });

  it("filters unofficial contestants", async () => {
    const baseRow = MockLeaderboardResponseDTO().rows[0];
    const leaderboard = MockLeaderboardResponseDTO({
      rows: [
        baseRow,
        {
          ...baseRow,
          memberId: `${baseRow.memberId}-unofficial`,
        },
      ],
    });
    const contest = MockContestResponseDTO();
    const members = [
      MockMemberResponseDTO({ id: baseRow.memberId }),
      MockMemberResponseDTO({
        id: `${baseRow.memberId}-unofficial`,
        type: MemberType.UNOFFICIAL_CONTESTANT,
      }),
    ];

    await renderWithProviders(
      <LeaderboardPage
        members={members}
        problems={[MockProblemResponseDTO()]}
        leaderboard={leaderboard}
      />,
      {
        session: MockSessionResponseDTO(),
        contest,
      },
    );

    expect(screen.getAllByTestId("leaderboard-member-row").length).toBe(2);
    expect(screen.getByTestId("does-show-unofficial")).toBeEnabled();

    fireEvent.click(screen.getByTestId("does-show-unofficial"));

    expect(screen.getAllByTestId("leaderboard-member-row").length).toBe(1);
  });

  it("displays the overall rank with unofficial contestants and the contestant rank without them", async () => {
    const baseRow = MockLeaderboardResponseDTO().rows[0];
    const leaderboard = MockLeaderboardResponseDTO({
      rows: [
        {
          ...baseRow,
          memberId: "unofficial",
          overallRank: 1,
          rank: undefined,
        },
        { ...baseRow, overallRank: 2, rank: 1 },
      ],
    });
    const members = [
      MockMemberResponseDTO({ id: baseRow.memberId }),
      MockMemberResponseDTO({
        id: "unofficial",
        type: MemberType.UNOFFICIAL_CONTESTANT,
      }),
    ];

    await renderWithProviders(
      <LeaderboardPage
        members={members}
        problems={[MockProblemResponseDTO()]}
        leaderboard={leaderboard}
      />,
      { session: MockSessionResponseDTO(), contest: MockContestResponseDTO() },
    );

    expect(
      screen.getAllByTestId("member-rank").map((it) => it.textContent),
    ).toEqual(["1", "2"]);

    fireEvent.click(screen.getByTestId("does-show-unofficial"));

    expect(
      screen.getAllByTestId("member-rank").map((it) => it.textContent),
    ).toEqual(["1"]);
  });

  it("hide the unfrozen leaderboard toggle and revealer button when contest is not frozen", async () => {
    const contest = MockContestResponseDTO({
      frozenAt: undefined,
    });

    await renderWithProviders(
      <LeaderboardPage
        members={[]}
        problems={[MockProblemResponseDTO()]}
        leaderboard={MockLeaderboardResponseDTO()}
        frozenLeaderboard={MockLeaderboardResponseDTO()}
      />,
      { session: MockSessionResponseDTO(), contest },
    );

    expect(screen.queryByTestId("unfrozen-toggle")).not.toBeInTheDocument();
    expect(screen.queryByTestId("revealer")).not.toBeInTheDocument();
  });

  it("toggles the unfrozen leaderboard", async () => {
    const frozenLeaderboard = MockLeaderboardResponseDTO();
    const leaderboard = MockLeaderboardResponseDTO({
      rows: [],
    });
    const contest = MockContestResponseDTO({
      frozenAt: MockDate.now().past(1).toISOString(),
    });

    await renderWithProviders(
      <LeaderboardPage
        members={membersOf(frozenLeaderboard, leaderboard)}
        problems={[MockProblemResponseDTO()]}
        leaderboard={leaderboard}
        frozenLeaderboard={frozenLeaderboard}
      />,
      { session: MockSessionResponseDTO(), contest },
    );

    expect(screen.getByTestId("unfrozen-toggle")).toBeEnabled();
    expect(screen.getAllByTestId("leaderboard-member-row").length).toBe(1);

    fireEvent.click(screen.getByTestId("unfrozen-toggle"));

    expect(
      screen.queryByTestId("leaderboard-member-row"),
    ).not.toBeInTheDocument();
  });

  it("renders the LeaderboardPageResolver", async () => {
    const contest = MockContestResponseDTO({
      frozenAt: MockDate.now().past(1).toISOString(),
    });

    await renderWithProviders(
      <LeaderboardPage
        members={[]}
        problems={[MockProblemResponseDTO()]}
        leaderboard={MockLeaderboardResponseDTO()}
        frozenLeaderboard={MockLeaderboardResponseDTO()}
      />,
      { session: MockSessionResponseDTO(), contest },
    );

    expect(
      screen.queryByTestId("leaderboard-page-resolver"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId("revealer"));
    expect(screen.getByTestId("leaderboard-page-resolver")).toBeInTheDocument();
  });

  it("has no accessibility violations", async () => {
    const leaderboard = MockLeaderboardResponseDTO();

    const { container } = await renderWithProviders(
      <LeaderboardPage
        members={membersOf(leaderboard)}
        problems={[MockProblemResponseDTO()]}
        leaderboard={leaderboard}
      />,
      { session: MockSessionResponseDTO(), contest: MockContestResponseDTO() },
    );

    expect(
      screen.getByRole("main", { name: "Leaderboard" }),
    ).toBeInTheDocument();
    await expectNoA11yViolations(container);
  });
});
