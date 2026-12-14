import { act, fireEvent, screen } from "@testing-library/react";

import { useToast } from "@/app/_lib/hook/useToast";
import { SubmissionsPageRecommendedAnswer } from "@/app/[slug]/(dashboard)/_common/submissions/SubmissionsPageRecommendedAnswer";
import { Composition } from "@/config/composition";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import {
  MockContestResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

describe("SubmissionsPageRecommendedAnswer", () => {
  const submission = MockSubmissionWithCodeAndExecutionsResponseDTO({
    status: SubmissionStatus.JUDGING,
    answer: undefined,
    recommendedAnswer: SubmissionAnswer.WRONG_ANSWER,
  });

  it("shows a faded badge without a button when it cannot be accepted", async () => {
    await renderWithProviders(
      <SubmissionsPageRecommendedAnswer
        submission={submission}
        recommendedAnswer={SubmissionAnswer.WRONG_ANSWER}
      />,
      { contest: MockContestResponseDTO() },
    );

    expect(screen.getByTestId("submission-recommended-answer")).toHaveClass(
      "opacity-60",
    );
    expect(screen.getByTestId("badge-wrong-answer")).toBeInTheDocument();
    expect(
      screen.queryByTestId("submission-recommended-answer-accept"),
    ).not.toBeInTheDocument();
  });

  it("accepts the recommended answer", async () => {
    const contest = MockContestResponseDTO();
    const onAccept = jest.fn();
    const updatedSubmission = MockSubmissionWithCodeAndExecutionsResponseDTO({
      answer: SubmissionAnswer.WRONG_ANSWER,
    });
    (
      Composition.submissionWriter.updateAnswer as jest.Mock
    ).mockResolvedValueOnce(updatedSubmission);

    await renderWithProviders(
      <SubmissionsPageRecommendedAnswer
        submission={submission}
        recommendedAnswer={SubmissionAnswer.WRONG_ANSWER}
        onAccept={onAccept}
      />,
      { contest },
    );

    expect(screen.getByTestId("submission-recommended-answer")).toHaveClass(
      "opacity-60",
    );
    const button = screen.getByTestId("submission-recommended-answer-accept");
    expect(button).toHaveAccessibleName("Accept the autojudge verdict");
    await act(async () => {
      fireEvent.click(button);
    });

    expect(Composition.submissionWriter.updateAnswer).toHaveBeenCalledWith(
      contest.id,
      submission.id,
      SubmissionAnswer.WRONG_ANSWER,
      submission.version,
    );
    expect(useToast().success).toHaveBeenCalled();
    expect(onAccept).toHaveBeenCalledWith(updatedSubmission);
  });

  it("shows a spinner and disables the button while accepting", async () => {
    (
      Composition.submissionWriter.updateAnswer as jest.Mock
    ).mockReturnValueOnce(new Promise(() => {}));

    await renderWithProviders(
      <SubmissionsPageRecommendedAnswer
        submission={submission}
        recommendedAnswer={SubmissionAnswer.WRONG_ANSWER}
        onAccept={jest.fn()}
      />,
      { contest: MockContestResponseDTO() },
    );

    const button = screen.getByTestId("submission-recommended-answer-accept");
    await act(async () => {
      fireEvent.click(button);
    });

    expect(button).toBeDisabled();
    expect(screen.getByTestId("spinner")).toBeInTheDocument();
  });

  it("shows toast when accepting fails", async () => {
    const onAccept = jest.fn();
    (
      Composition.submissionWriter.updateAnswer as jest.Mock
    ).mockRejectedValueOnce(new Error("Failed"));

    await renderWithProviders(
      <SubmissionsPageRecommendedAnswer
        submission={submission}
        recommendedAnswer={SubmissionAnswer.WRONG_ANSWER}
        onAccept={onAccept}
      />,
      { contest: MockContestResponseDTO() },
    );

    await act(async () => {
      fireEvent.click(
        screen.getByTestId("submission-recommended-answer-accept"),
      );
    });

    expect(useToast().error).toHaveBeenCalled();
    expect(onAccept).not.toHaveBeenCalled();
  });
});
