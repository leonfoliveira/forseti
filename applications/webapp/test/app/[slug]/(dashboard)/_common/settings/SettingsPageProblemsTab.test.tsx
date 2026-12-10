import { act, fireEvent, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";

import { useToast } from "@/app/_lib/hook/useToast";
import {
  SettingsForm,
  SettingsFormType,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { SettingsPageProblemsTab } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageProblemsTab";
import { Composition } from "@/config/composition";
import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import {
  MockAttachmentResponseDTO,
  MockContestWithMembersAndProblemsDTO,
  MockProblemWithTestCasesResponseDTO,
} from "@/test/mock/response/MockDTOs";
import {
  renderHookWithProviders,
  renderWithProviders,
} from "@/test/render-with-providers";

describe("SettingsPageProblemsTab", () => {
  it("fills the form with problems", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    fireEvent.click(screen.getByTestId("add-problem-button"));

    fireEvent.change(screen.getByTestId("problem-title"), {
      target: { value: "New Problem" },
    });
    fireEvent.change(screen.getByTestId("problem-time-limit"), {
      target: { value: "1000" },
    });
    fireEvent.change(screen.getByTestId("problem-memory-limit"), {
      target: { value: "256" },
    });
    expect(screen.queryByTestId("problem-float-tolerance")).toBeNull();
    fireEvent.change(screen.getByTestId("problem-checker-type"), {
      target: { value: "FLOAT" },
    });
    fireEvent.change(await screen.findByTestId("problem-float-tolerance"), {
      target: { value: "0.0001" },
    });
    fireEvent.change(screen.getByTestId("problem-description"), {
      target: {
        files: [new File([""], "description.pdf", { type: "application/pdf" })],
      },
    });
    fireEvent.change(screen.getByTestId("problem-test-cases"), {
      target: {
        files: [
          new File(["zip"], "test-cases.zip", { type: "application/zip" }),
        ],
      },
    });

    expect(form.current.getValues("problems")).toEqual([
      {
        color: expect.any(String),
        title: "New Problem",
        timeLimitMs: "1000",
        memoryLimitMb: "256",
        checkerType: "FLOAT",
        floatTolerance: "0.0001",
        newDescription: [expect.any(File)],
        newTestCases: [expect.any(File)],
        checkerLanguage: "",
      },
    ]);

    fireEvent.click(screen.getByTestId("remove-problem-button"));
    expect(form.current.getValues("problems")).toEqual([]);
  });

  it("fills the custom checker", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    fireEvent.click(screen.getByTestId("add-problem-button"));
    expect(screen.queryByTestId("problem-checker-language")).toBeNull();
    expect(screen.queryByTestId("problem-checker-code")).toBeNull();
    fireEvent.change(screen.getByTestId("problem-checker-type"), {
      target: { value: "CUSTOM" },
    });
    fireEvent.change(await screen.findByTestId("problem-checker-language"), {
      target: { value: "CPP_17" },
    });
    fireEvent.change(screen.getByTestId("problem-checker-code"), {
      target: { files: [new File(["int main() {}"], "checker.cpp")] },
    });

    expect(form.current.getValues("problems")[0]).toMatchObject({
      checkerType: "CUSTOM",
      checkerLanguage: "CPP_17",
      newChecker: [expect.any(File)],
    });
    expect(screen.queryByTestId("problem-float-tolerance")).toBeNull();
    expect(screen.queryByTestId("problem-checker-download")).toBeNull();
  });

  it("downloads the custom checker file", async () => {
    const checker = MockAttachmentResponseDTO({
      context: AttachmentContext.PROBLEM_CHECKER,
      filename: "checker.py",
    });
    const contest = MockContestWithMembersAndProblemsDTO({
      problems: [
        MockProblemWithTestCasesResponseDTO({
          checkerType: ProblemCheckerType.CUSTOM,
          checker,
          checkerLanguage: SubmissionLanguage.PYTHON_312,
        }),
      ],
    });
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: SettingsForm.fromResponseDTO(contest),
      }),
    );

    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("problem-checker-download"));
    });

    expect(Composition.attachmentReader.download).toHaveBeenCalledWith(
      contest.id,
      checker,
    );
  });

  it("disables adding problems at the limit", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    const addButton = screen.getByTestId("add-problem-button");
    for (let i = 0; i < 20; i++) {
      fireEvent.click(addButton);
    }

    expect(form.current.getValues("problems")).toHaveLength(20);
    expect(addButton).toBeDisabled();
  });

  it("moves problem up and down", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      problems: [
        MockProblemWithTestCasesResponseDTO(),
        MockProblemWithTestCasesResponseDTO(),
      ],
    });
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: SettingsForm.fromResponseDTO(contest),
      }),
    );

    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    expect(form.current.getValues("problems")[0]._id).toBe(
      SettingsForm.fromResponseDTO(contest).problems[0]._id,
    );
    expect(form.current.getValues("problems")[1]._id).toBe(
      SettingsForm.fromResponseDTO(contest).problems[1]._id,
    );

    fireEvent.click(screen.getAllByTestId("move-problem-down-button")[0]);

    expect(form.current.getValues("problems")[0]._id).toBe(
      SettingsForm.fromResponseDTO(contest).problems[1]._id,
    );
    expect(form.current.getValues("problems")[1]._id).toBe(
      SettingsForm.fromResponseDTO(contest).problems[0]._id,
    );

    fireEvent.click(screen.getAllByTestId("move-problem-up-button")[1]);

    expect(form.current.getValues("problems")[0]._id).toBe(
      SettingsForm.fromResponseDTO(contest).problems[0]._id,
    );
    expect(form.current.getValues("problems")[1]._id).toBe(
      SettingsForm.fromResponseDTO(contest).problems[1]._id,
    );
  });

  it("downloads description file", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: SettingsForm.fromResponseDTO(contest),
      }),
    );

    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("problem-description-download"));
    });

    expect(Composition.attachmentReader.download).toHaveBeenCalledWith(
      contest.id,
      contest.problems[0].description,
    );
  });

  it("show toast on description download error", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    (Composition.attachmentReader.download as jest.Mock).mockRejectedValueOnce(
      new Error("Download failed"),
    );
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: SettingsForm.fromResponseDTO(contest),
      }),
    );

    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("problem-description-download"));
    });

    expect(useToast().error).toHaveBeenCalled();
  });

  it("downloads test cases file", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: SettingsForm.fromResponseDTO(contest),
      }),
    );

    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("problem-test-cases-download"));
    });

    expect(Composition.attachmentReader.download).toHaveBeenCalledWith(
      contest.id,
      contest.problems[0].testCases,
    );
  });

  it("show toast on test cases download error", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    (Composition.attachmentReader.download as jest.Mock).mockRejectedValueOnce(
      new Error("Download failed"),
    );
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: SettingsForm.fromResponseDTO(contest),
      }),
    );

    await renderWithProviders(
      <SettingsPageProblemsTab contest={contest} form={form.current} />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("problem-test-cases-download"));
    });

    expect(useToast().error).toHaveBeenCalled();
  });
});
