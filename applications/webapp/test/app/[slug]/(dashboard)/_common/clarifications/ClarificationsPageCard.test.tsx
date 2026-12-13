import { fireEvent, screen } from "@testing-library/dom";
import { act } from "@testing-library/react";

import { useToast } from "@/app/_lib/hook/useToast";
import { ClarificationAnswerForm } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationAnswerForm";
import { ClarificationsPageCard } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationsPageCard";
import { Composition } from "@/config/composition";
import {
  MockClarificationResponseDTO,
  MockMemberResponseDTO,
  MockProblemResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/_lib/component/feedback/ConfirmationDialog", () => ({
  ConfirmationDialog: ({ isOpen, onConfirm }: never) =>
    isOpen ? (
      <button onClick={onConfirm} data-testid="confirmation-confirm-button">
        Confirm
      </button>
    ) : null,
}));

describe("ClarificationsPageCard", () => {
  describe("Cannot answer clarifications", () => {
    it("should render clarifications card without problem", async () => {
      const member = MockMemberResponseDTO();
      const clarification = MockClarificationResponseDTO({
        memberId: member.id,
        problemId: undefined,
        answer: undefined,
      });
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          member={member}
          contestId="test-contest"
        />,
      );

      expect(screen.getByTestId("clarification-member-name")).toHaveTextContent(
        member.name,
      );
      expect(
        screen.queryByTestId("clarification-delete-button"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("clarification-created-at"),
      ).not.toBeEmptyDOMElement();
      expect(screen.queryByTestId("clarification-text")).toHaveTextContent(
        clarification.text,
      );
      expect(
        screen.queryByTestId("clarification-answer-card"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("clarification-answer-form"),
      ).not.toBeInTheDocument();
    });

    it("should render clarifications card with problem", async () => {
      const member = MockMemberResponseDTO();
      const problem = MockProblemResponseDTO();
      const clarification = MockClarificationResponseDTO({
        memberId: member.id,
        problemId: problem.id,
        answer: undefined,
      });
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          member={member}
          problem={problem}
          contestId="test-contest"
        />,
      );

      expect(screen.getByTestId("clarification-member-name")).toHaveTextContent(
        member.name,
      );
      expect(
        screen.queryByTestId("clarification-delete-button"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("clarification-created-at"),
      ).not.toBeEmptyDOMElement();
      expect(screen.queryByTestId("clarification-text")).toHaveTextContent(
        clarification.text,
      );
      expect(
        screen.queryByTestId("clarification-problem-title"),
      ).toHaveTextContent(problem.letter);
      expect(
        screen.queryByTestId("clarification-answer-card"),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByTestId("clarification-answer-form"),
      ).not.toBeInTheDocument();
    });

    it("should render answer if clarification is answered", async () => {
      const answerMember = MockMemberResponseDTO({ name: "Judge" });
      const clarification = MockClarificationResponseDTO({
        answer: {
          memberId: answerMember.id,
          text: "The meaning of life is 42.",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      });
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          answerMember={answerMember}
          contestId="test-contest"
        />,
      );

      expect(
        screen.getByTestId("clarification-answer-card"),
      ).toBeInTheDocument();
      expect(screen.getByTestId("clarification-answer-card")).toHaveTextContent(
        clarification.answer!.text,
      );
      expect(
        screen.queryByTestId("clarification-answer-member-name"),
      ).toHaveTextContent(answerMember.name);
    });
  });

  describe("Can answer clarifications", () => {
    it("should render answer form when canAnswer is true and clarification is unanswered", async () => {
      const clarification = MockClarificationResponseDTO({
        answer: undefined,
      });
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          contestId="test-contest"
          onAnswer={() => {}}
          onPublish={() => {}}
        />,
      );

      expect(
        screen.getByTestId("clarification-answer-form"),
      ).toBeInTheDocument();
    });

    it("should not render answer form when canAnswer is true but clarification is already answered", async () => {
      const clarification = MockClarificationResponseDTO({});
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          contestId="test-contest"
          onAnswer={() => {}}
          onPublish={() => {}}
        />,
      );

      expect(
        screen.queryByTestId("clarification-answer-form"),
      ).not.toBeInTheDocument();
    });

    it("should create answer when form is submitted", async () => {
      const newClarification = MockClarificationResponseDTO({});
      (
        Composition.clarificationWriter.answer as jest.Mock
      ).mockResolvedValueOnce(newClarification);
      const clarification = MockClarificationResponseDTO({ answer: undefined });
      const onAnswer = jest.fn();
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          contestId="test-contest"
          onAnswer={onAnswer}
          onPublish={() => {}}
        />,
      );

      expect(
        screen.getByTestId("clarification-answer-form"),
      ).toBeInTheDocument();
      fireEvent.change(screen.getByTestId("clarification-answer-textarea"), {
        target: { value: "This is an answer" },
      });
      await act(async () => {
        fireEvent.click(
          screen.getByTestId("clarification-answer-submit-button"),
        );
      });

      expect(Composition.clarificationWriter.answer).toHaveBeenCalledWith(
        "test-contest",
        clarification.id,
        ClarificationAnswerForm.toInputDTO(
          { text: "This is an answer" },
          clarification.version,
        ),
      );
      expect(useToast().success).toHaveBeenCalled();
      expect(onAnswer).toHaveBeenCalledWith(newClarification);
    });

    it("should show error toast when creating answer fails", async () => {
      (
        Composition.clarificationWriter.answer as jest.Mock
      ).mockRejectedValueOnce(new Error("Failed to create answer"));
      const clarification = MockClarificationResponseDTO({ answer: undefined });
      await renderWithProviders(
        <ClarificationsPageCard
          clarification={clarification}
          contestId="test-contest"
          onAnswer={() => {}}
          onPublish={() => {}}
        />,
      );

      expect(
        screen.getByTestId("clarification-answer-form"),
      ).toBeInTheDocument();
      fireEvent.change(screen.getByTestId("clarification-answer-textarea"), {
        target: { value: "This is an answer" },
      });
      await act(async () => {
        fireEvent.click(
          screen.getByTestId("clarification-answer-submit-button"),
        );
      });

      expect(Composition.clarificationWriter.answer).toHaveBeenCalledWith(
        "test-contest",
        clarification.id,
        ClarificationAnswerForm.toInputDTO(
          { text: "This is an answer" },
          clarification.version,
        ),
      );
      expect(useToast().error).toHaveBeenCalled();
    });
  });

  it("should publish clarification when publish button is clicked", async () => {
    const clarification = MockClarificationResponseDTO({ isPublic: false });
    const onPublish = jest.fn();
    (
      Composition.clarificationWriter.publish as jest.Mock
    ).mockResolvedValueOnce(clarification);
    await renderWithProviders(
      <ClarificationsPageCard
        clarification={clarification}
        contestId="test-contest"
        onAnswer={() => {}}
        onPublish={onPublish}
      />,
    );

    fireEvent.click(screen.getByTestId("clarification-publish-button"));
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-confirm-button"));
    });
    expect(Composition.clarificationWriter.publish).toHaveBeenCalledWith(
      "test-contest",
      clarification.id,
      clarification.version,
    );
    expect(onPublish).toHaveBeenCalledWith(clarification);
  });

  it("should show error toast when publishing fails", async () => {
    const clarification = MockClarificationResponseDTO({ isPublic: false });
    const onPublish = jest.fn();
    (
      Composition.clarificationWriter.publish as jest.Mock
    ).mockRejectedValueOnce(new Error("Failed to publish"));
    await renderWithProviders(
      <ClarificationsPageCard
        clarification={clarification}
        contestId="test-contest"
        onAnswer={() => {}}
        onPublish={onPublish}
      />,
    );

    fireEvent.click(screen.getByTestId("clarification-publish-button"));
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-confirm-button"));
    });

    expect(Composition.clarificationWriter.publish).toHaveBeenCalledWith(
      "test-contest",
      clarification.id,
      clarification.version,
    );
    expect(useToast().error).toHaveBeenCalled();
  });
});
