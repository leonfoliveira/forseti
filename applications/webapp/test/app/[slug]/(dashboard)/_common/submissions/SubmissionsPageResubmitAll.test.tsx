import { act, fireEvent, screen } from "@testing-library/react";

import { useToast } from "@/app/_lib/hook/useToast";
import { SubmissionsPageResubmitAll } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageResubmitAll";
import { Composition } from "@/config/composition";
import { MemberType } from "@/domain/enumerate/MemberType";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import {
  MockContestResponseDTO,
  MockMemberResponseDTO,
  MockProblemResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("SubmissionsPageResubmitAll", () => {
  const contest = MockContestResponseDTO();
  const contestant = MockMemberResponseDTO({ name: "Ada" });
  const unofficial = MockMemberResponseDTO({
    name: "Grace",
    type: MemberType.UNOFFICIAL_CONTESTANT,
  });
  const judge = MockMemberResponseDTO({
    name: "Judge Dredd",
    type: MemberType.JUDGE,
  });
  const problem = MockProblemResponseDTO({ letter: "B", title: "Bridges" });

  async function render(onResubmitAll = jest.fn()) {
    await renderWithProviders(
      <SubmissionsPageResubmitAll
        members={[contestant, unofficial, judge]}
        problems={[problem]}
        onResubmitAll={onResubmitAll}
      />,
      { contest },
    );
    return onResubmitAll;
  }

  async function confirm() {
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-dialog-confirm-button"));
    });
  }

  it("lists only contestants and problems as filters and warns that it may take a while", async () => {
    await render();

    expect(
      screen.getByTestId("submissions-page-resubmit-all"),
    ).toHaveTextContent("Resubmit submissions");
    const memberSelect = screen.getByTestId(
      "submissions-resubmit-all-form-member",
    );
    expect(memberSelect).toHaveTextContent("All contestants");
    expect(memberSelect).toHaveTextContent("Ada");
    expect(memberSelect).toHaveTextContent("Grace");
    expect(memberSelect).not.toHaveTextContent("Judge Dredd");
    expect(
      screen.getByTestId("submissions-resubmit-all-form-problem"),
    ).toHaveTextContent("B. Bridges");
    expect(
      screen.getByTestId("confirmation-dialog-description"),
    ).toHaveTextContent("may take a while");
  });

  it("resubmits every submission when no filter is chosen", async () => {
    const submissions = [MockSubmissionWithCodeAndExecutionsResponseDTO()];
    (
      Composition.submissionWriter.resubmitAll as jest.Mock
    ).mockResolvedValueOnce(submissions);
    const onResubmitAll = await render();

    await confirm();

    expect(Composition.submissionWriter.resubmitAll).toHaveBeenCalledWith(
      contest.id,
      { memberId: null, problemId: null, status: null },
    );
    expect(onResubmitAll).toHaveBeenCalledWith(submissions);
    expect(useToast().success).toHaveBeenCalledWith(
      "[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.resubmitSuccess",
      { count: 1 },
    );
  });

  it("resubmits only the submissions matching the chosen filters", async () => {
    (
      Composition.submissionWriter.resubmitAll as jest.Mock
    ).mockResolvedValueOnce([]);
    await render();

    fireEvent.change(
      screen.getByTestId("submissions-resubmit-all-form-member"),
      { target: { value: contestant.id } },
    );
    fireEvent.change(
      screen.getByTestId("submissions-resubmit-all-form-problem"),
      { target: { value: problem.id } },
    );
    fireEvent.click(
      screen.getByTestId("submissions-resubmit-all-form-only-failed"),
    );
    await confirm();

    expect(Composition.submissionWriter.resubmitAll).toHaveBeenCalledWith(
      contest.id,
      {
        memberId: contestant.id,
        problemId: problem.id,
        status: SubmissionStatus.FAILED,
      },
    );
  });

  it("disables the filters while resubmitting", async () => {
    let resolve: (value: unknown) => void = () => {};
    (Composition.submissionWriter.resubmitAll as jest.Mock).mockReturnValueOnce(
      new Promise((r) => (resolve = r)),
    );
    await render();

    await confirm();

    expect(
      screen.getByTestId("submissions-resubmit-all-form-member"),
    ).toBeDisabled();
    await act(async () => resolve([]));
  });

  it("shows a toast when resubmitting fails", async () => {
    (
      Composition.submissionWriter.resubmitAll as jest.Mock
    ).mockRejectedValueOnce(new Error("boom"));
    const onResubmitAll = await render();

    await confirm();

    expect(useToast().error).toHaveBeenCalledWith(
      "[slug].(dashboard)._common.submissions.SubmissionsPageResubmitAll.resubmitFailed",
    );
    expect(onResubmitAll).not.toHaveBeenCalled();
  });
});
