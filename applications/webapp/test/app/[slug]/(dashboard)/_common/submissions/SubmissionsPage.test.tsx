import { act, fireEvent, screen } from "@testing-library/react";
import React from "react";
import { mockAllIsIntersecting } from "react-intersection-observer/test-utils";

import { SubmissionsPage } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPage";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { expectNoA11yViolations } from "@/test/a11y/axe";
import {
  MockContestWithMembersAndProblemsDTO,
  MockMemberResponseDTO,
  MockProblemResponseDTO,
  MockSessionResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
  MockSubmissionWithCodeResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/_lib/hook/useContestStatusWatcher", () => ({
  useContestStatusWatcher: () => ContestStatus.IN_PROGRESS,
}));
jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageForm",
  () => ({
    SubmissionsPageForm: () => <div data-testid="create-form">Create form</div>,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageResubmitAll",
  () => ({
    SubmissionsPageResubmitAll: () => (
      <button data-testid="submissions-page-resubmit-all">Resubmit</button>
    ),
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageActionsMenu",
  () => ({
    SubmissionsPageActionsMenu: () => (
      <span data-testid="actions-menu">Actions</span>
    ),
  }),
);

describe("SubmissionsPage", () => {
  it("renders submissions table", async () => {
    const member = MockMemberResponseDTO();
    const problem = MockProblemResponseDTO();
    const submissions = [
      MockSubmissionWithCodeResponseDTO({
        memberId: member.id,
        problemId: problem.id,
      }),
    ];

    await renderWithProviders(
      <SubmissionsPage
        submissions={submissions}
        memberSubmissions={[]}
        members={[member]}
        problems={[problem]}
        onCreate={jest.fn()}
      />,
      { session: MockSessionResponseDTO() },
    );

    expect(
      screen.getByTestId("submission-timestamp"),
    ).not.toBeEmptyDOMElement();
    expect(screen.getByTestId("submission-member")).toHaveTextContent(
      member.name,
    );
    expect(screen.getByTestId("submission-problem")).toHaveTextContent(
      problem.letter,
    );
    expect(screen.getByTestId("submission-language")).toHaveTextContent(
      "GNU G++17 13 (-O2)",
    );
    expect(screen.getByTestId("submission-status")).toHaveTextContent("Judged");
    expect(screen.getByTestId("submission-answer")).toHaveTextContent(
      "Accepted",
    );
  });

  describe("resubmit all", () => {
    it("shows the resubmit all button when allowed and the autojudge is enabled", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[]}
          members={[]}
          problems={[]}
          onResubmitAll={jest.fn()}
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.getByTestId("submissions-page-resubmit-all"),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("only-mine-toggle")).not.toBeInTheDocument();
    });

    it("hides the resubmit all button when not allowed", async () => {
      await renderWithProviders(
        <SubmissionsPage submissions={[]} members={[]} problems={[]} />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.queryByTestId("submissions-page-resubmit-all"),
      ).not.toBeInTheDocument();
    });

    it("hides the resubmit all button when the autojudge is disabled", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        settings: {
          ...MockContestWithMembersAndProblemsDTO().settings,
          autoJudgeMode: AutoJudgeMode.DISABLED,
        },
      });

      await renderWithProviders(
        <SubmissionsPage
          submissions={[]}
          members={[]}
          problems={[]}
          onResubmitAll={jest.fn()}
        />,
        { session: MockSessionResponseDTO(), contest },
      );

      expect(
        screen.queryByTestId("submissions-page-resubmit-all"),
      ).not.toBeInTheDocument();
    });
  });

  it("filters only the submissions of the current member", async () => {
    const session = MockSessionResponseDTO();
    const memberSubmissions = [
      MockSubmissionWithCodeResponseDTO({
        memberId: session.member.id,
      }),
    ];
    const submissions = [
      MockSubmissionWithCodeResponseDTO(),
      memberSubmissions[0],
    ];

    await renderWithProviders(
      <SubmissionsPage
        submissions={submissions}
        memberSubmissions={memberSubmissions}
        members={[]}
        problems={[]}
        onCreate={jest.fn()}
      />,
      { session },
    );

    expect(screen.getAllByTestId("submission-row").length).toBe(2);

    fireEvent.click(screen.getByTestId("only-mine-toggle"));

    expect(screen.getAllByTestId("submission-row").length).toBe(1);
  });

  it("renders create form", async () => {
    await renderWithProviders(
      <SubmissionsPage
        submissions={[]}
        memberSubmissions={[]}
        members={[]}
        problems={[]}
        onCreate={jest.fn()}
      />,
      { session: MockSessionResponseDTO() },
    );

    fireEvent.click(screen.getByTestId("open-create-form-button"));

    expect(screen.getByTestId("create-form")).toBeInTheDocument();
  });

  it("renders actions menu", async () => {
    const submissions = [MockSubmissionWithCodeResponseDTO()];

    await renderWithProviders(
      <SubmissionsPage
        submissions={submissions}
        memberSubmissions={[]}
        members={[]}
        problems={[]}
        canDownloadAny
        canViewExecutions
        onEdit={jest.fn()}
        onCreatePrintRequest={jest.fn()}
      />,
      { session: MockSessionResponseDTO() },
    );

    expect(screen.getByTestId("actions-menu")).toBeInTheDocument();
  });

  describe("judging warnings", () => {
    const now = new Date("2026-01-01T01:00:00Z");
    const sixMinutesAgo = "2026-01-01T00:54:00Z";
    const fourMinutesAgo = "2026-01-01T00:56:00Z";

    beforeEach(() => {
      jest.setSystemTime(now);
    });

    it("warns about submissions judging for longer than the threshold", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[
            MockSubmissionWithCodeResponseDTO({
              status: SubmissionStatus.JUDGING,
              answer: undefined,
              updatedAt: sixMinutesAgo,
            }),
          ]}
          members={[]}
          problems={[]}
          warnPendingJudging
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.getByTestId("submission-stale-judging-warning"),
      ).toBeInTheDocument();
    });

    it("warns once a judging submission crosses the threshold", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[
            MockSubmissionWithCodeResponseDTO({
              status: SubmissionStatus.JUDGING,
              answer: undefined,
              updatedAt: fourMinutesAgo,
            }),
          ]}
          members={[]}
          problems={[]}
          warnPendingJudging
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.queryByTestId("submission-stale-judging-warning"),
      ).not.toBeInTheDocument();

      await act(async () => jest.advanceTimersByTime(90 * 1000));

      expect(
        screen.getByTestId("submission-stale-judging-warning"),
      ).toBeInTheDocument();
    });

    it("does not warn about submissions that are not judging", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[
            MockSubmissionWithCodeResponseDTO({ updatedAt: sixMinutesAgo }),
          ]}
          members={[]}
          problems={[]}
          warnPendingJudging
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.queryByTestId("submission-stale-judging-warning"),
      ).not.toBeInTheDocument();
    });

    it("does not warn when the warning is disabled", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[
            MockSubmissionWithCodeResponseDTO({
              status: SubmissionStatus.JUDGING,
              answer: undefined,
              updatedAt: sixMinutesAgo,
            }),
          ]}
          members={[]}
          problems={[]}
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.queryByTestId("submission-stale-judging-warning"),
      ).not.toBeInTheDocument();
    });

    it("warns that judging submissions need manual judging when the autojudge is disabled", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        settings: {
          ...MockContestWithMembersAndProblemsDTO().settings,
          autoJudgeMode: AutoJudgeMode.DISABLED,
        },
      });

      await renderWithProviders(
        <SubmissionsPage
          submissions={[
            MockSubmissionWithCodeResponseDTO({
              status: SubmissionStatus.JUDGING,
              answer: undefined,
              updatedAt: fourMinutesAgo,
            }),
            MockSubmissionWithCodeResponseDTO({ updatedAt: sixMinutesAgo }),
          ]}
          members={[]}
          problems={[]}
          warnPendingJudging
        />,
        { session: MockSessionResponseDTO(), contest },
      );

      expect(
        screen.getAllByTestId("submission-manual-judging-warning"),
      ).toHaveLength(1);
      expect(
        screen.queryByTestId("submission-stale-judging-warning"),
      ).not.toBeInTheDocument();
    });

    it("warns that a recommended answer needs review instead of being stale", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[
            MockSubmissionWithCodeAndExecutionsResponseDTO({
              status: SubmissionStatus.JUDGING,
              answer: undefined,
              recommendedAnswer: SubmissionAnswer.ACCEPTED,
              updatedAt: sixMinutesAgo,
            }),
          ]}
          members={[]}
          problems={[]}
          warnPendingJudging
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.getByTestId("submission-review-judging-warning"),
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId("submission-stale-judging-warning"),
      ).not.toBeInTheDocument();
    });
  });

  describe("recommended answer", () => {
    const submission = MockSubmissionWithCodeAndExecutionsResponseDTO({
      status: SubmissionStatus.JUDGING,
      answer: undefined,
      recommendedAnswer: SubmissionAnswer.ACCEPTED,
    });

    it("lets judges accept the recommended answer", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[submission]}
          members={[]}
          problems={[]}
          onEdit={jest.fn()}
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(screen.getByTestId("submission-status")).toHaveTextContent(
        "Judging",
      );
      expect(
        screen.getByTestId("submission-recommended-answer-accept"),
      ).toBeInTheDocument();
    });

    it("shows the recommended answer read-only without edit permission", async () => {
      await renderWithProviders(
        <SubmissionsPage
          submissions={[submission]}
          members={[]}
          problems={[]}
        />,
        {
          session: MockSessionResponseDTO(),
          contest: MockContestWithMembersAndProblemsDTO(),
        },
      );

      expect(
        screen.getByTestId("submission-recommended-answer"),
      ).toBeInTheDocument();
      expect(
        screen.queryByTestId("submission-recommended-answer-accept"),
      ).not.toBeInTheDocument();
    });
  });

  it("has no accessibility violations", async () => {
    const member = MockMemberResponseDTO();
    const problem = MockProblemResponseDTO();

    const { container } = await renderWithProviders(
      <SubmissionsPage
        submissions={[
          MockSubmissionWithCodeResponseDTO({
            memberId: member.id,
            problemId: problem.id,
          }),
        ]}
        memberSubmissions={[]}
        members={[member]}
        problems={[problem]}
        onCreate={jest.fn()}
      />,
      { session: MockSessionResponseDTO() },
    );

    await expectNoA11yViolations(container);
  });

  it("loads older submissions, or older own submissions in the only mine view", async () => {
    const session = MockSessionResponseDTO();
    const onLoadMore = jest.fn().mockReturnValue(new Promise(() => {}));
    const onLoadMoreMemberSubmissions = jest
      .fn()
      .mockReturnValue(new Promise(() => {}));

    await renderWithProviders(
      <SubmissionsPage
        submissions={[]}
        memberSubmissions={[]}
        members={[]}
        problems={[]}
        hasMore
        onLoadMore={onLoadMore}
        memberSubmissionsHasMore
        onLoadMoreMemberSubmissions={onLoadMoreMemberSubmissions}
      />,
      { session, contest: MockContestWithMembersAndProblemsDTO() },
    );
    await act(async () => mockAllIsIntersecting(true));

    expect(onLoadMore).toHaveBeenCalledTimes(1);
    expect(onLoadMoreMemberSubmissions).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(screen.getByTestId("only-mine-toggle"));
    });
    await act(async () => mockAllIsIntersecting(true));

    expect(onLoadMoreMemberSubmissions).toHaveBeenCalledTimes(1);
  });
});
