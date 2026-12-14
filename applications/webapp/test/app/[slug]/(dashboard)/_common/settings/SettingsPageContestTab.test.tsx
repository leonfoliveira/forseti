import { act, fireEvent, screen } from "@testing-library/react";
import React from "react";
import { useForm } from "react-hook-form";

import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useToast } from "@/app/_lib/hook/useToast";
import { SettingsFormType } from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { SettingsPageContestTab } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageContestTab";
import { Composition } from "@/config/composition";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import {
  MockContestWithMembersAndProblemsDTO,
  MockLeaderboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import {
  renderHookWithProviders,
  renderWithProviders,
} from "@/test/render-with-providers";

jest.mock("@/app/_lib/hook/useContestStatusWatcher", () => ({
  useContestStatusWatcher: jest.fn(() => ContestStatus.NOT_STARTED),
}));

describe("SettingsPageContestTab", () => {
  it("fills contest fields", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={MockContestWithMembersAndProblemsDTO()}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    fireEvent.change(screen.getByTestId("contest-slug"), {
      target: { value: "new-slug" },
    });
    fireEvent.change(screen.getByTestId("contest-title"), {
      target: { value: "New Contest Title" },
    });
    fireEvent.change(screen.getByTestId("contest-start-at"), {
      target: { value: "2024-06-01T10:00" },
    });
    fireEvent.change(screen.getByTestId("contest-end-at"), {
      target: { value: "2024-06-01T12:00" },
    });
    fireEvent.change(screen.getByTestId("contest-auto-freeze-at"), {
      target: { value: "2024-06-01T11:00" },
    });
    fireEvent.change(screen.getByTestId("contest-ip-cidrs"), {
      target: { value: "0.0.0.0/0" },
    });
    fireEvent.click(screen.getByTestId("contest-language-CPP_17"));
    fireEvent.change(screen.getByTestId("contest-auto-judge-mode"), {
      target: { value: AutoJudgeMode.RECOMMEND_ALL },
    });
    fireEvent.click(screen.getByTestId("contest-clarification-enabled"));
    fireEvent.click(screen.getByTestId("contest-print-request-enabled"));
    fireEvent.click(screen.getByTestId("contest-balloon-enabled"));
    fireEvent.click(screen.getByTestId("contest-spectator-enabled"));

    expect(form.current.getValues()).toEqual(
      expect.objectContaining({
        contest: expect.objectContaining({
          slug: "new-slug",
          title: "New Contest Title",
          startAt: "2024-06-01T10:00",
          endAt: "2024-06-01T12:00",
          autoFreezeAt: "2024-06-01T11:00",
          ipCIDRs: "0.0.0.0/0",
          languages: {
            ...Object.keys(SubmissionLanguage).reduce(
              (acc, lang) => {
                (acc as any)[lang] = undefined as any;
                return acc;
              },
              {} as Record<keyof typeof SubmissionLanguage, boolean>,
            ),
            CPP_17: true,
          },
          settings: {
            autoJudgeMode: AutoJudgeMode.RECOMMEND_ALL,
            isClarificationEnabled: true,
            isPrintRequestEnabled: true,
            isBalloonEnabled: true,
            isSpectatorEnabled: true,
          },
        }),
      }),
    );
  });

  it("freezes contest successfully", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      frozenAt: undefined,
    });
    const updatedContest = MockContestWithMembersAndProblemsDTO();
    (Composition.contestWriter.freeze as jest.Mock).mockResolvedValue(
      updatedContest,
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.IN_PROGRESS,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    const { store } = await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("freeze-toggle-button")).toHaveTextContent(
      "Freeze",
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("freeze-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[0],
      );
    });

    expect(Composition.contestWriter.freeze).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().success).toHaveBeenCalled();
    const { members, problems, ...contestFields } = updatedContest;
    expect(store.getState().adminDashboard.contest).toEqual(contestFields);
    expect(store.getState().adminDashboard.members).toEqual(members);
    expect(store.getState().adminDashboard.problems).toEqual(problems);
    expect(store.getState().contest).toEqual(updatedContest);
  });

  it("shows toast on freeze failure", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      frozenAt: undefined,
    });
    (Composition.contestWriter.freeze as jest.Mock).mockRejectedValue(
      new Error("Freeze failed"),
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.IN_PROGRESS,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("freeze-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[0],
      );
    });

    expect(Composition.contestWriter.freeze).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().error).toHaveBeenCalled();
  });

  it("unfreezes contest successfully", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      frozenAt: new Date().toISOString(),
    });
    const updatedContest = MockContestWithMembersAndProblemsDTO({
      frozenAt: undefined,
    });
    (Composition.contestWriter.unfreeze as jest.Mock).mockResolvedValue(
      updatedContest,
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.IN_PROGRESS,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    const { store } = await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("freeze-toggle-button")).toHaveTextContent(
      "Unfreeze",
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("freeze-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[0],
      );
    });

    expect(Composition.contestWriter.unfreeze).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().success).toHaveBeenCalled();
    const { members, problems, ...contestFields } = updatedContest;
    expect(store.getState().adminDashboard.contest).toEqual(contestFields);
    expect(store.getState().adminDashboard.members).toEqual(members);
    expect(store.getState().adminDashboard.problems).toEqual(problems);
    expect(store.getState().contest).toEqual(updatedContest);
  });

  it("shows toast on unfreeze failure", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      frozenAt: new Date().toISOString(),
    });
    (Composition.contestWriter.unfreeze as jest.Mock).mockRejectedValue(
      new Error("Unfreeze failed"),
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.IN_PROGRESS,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("freeze-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[0],
      );
    });

    expect(Composition.contestWriter.unfreeze).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().error).toHaveBeenCalled();
  });

  it("disables freeze button when contest is not started", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.NOT_STARTED,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("freeze-toggle-button")).toBeDisabled();
  });

  it("disables freeze button when contest has ended and it is not frozen", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      frozenAt: undefined,
    });
    (useContestStatusWatcher as jest.Mock).mockReturnValue(ContestStatus.ENDED);

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("freeze-toggle-button")).toBeDisabled();
  });

  it("force start contest", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const updatedContest = MockContestWithMembersAndProblemsDTO();
    (Composition.contestWriter.forceStart as jest.Mock).mockResolvedValue(
      updatedContest,
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.NOT_STARTED,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    const { store } = await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("force-toggle-button")).toHaveTextContent(
      "Force Start",
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("force-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[1],
      );
    });

    expect(Composition.contestWriter.forceStart).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().success).toHaveBeenCalled();
    const { members, problems, ...contestFields } = updatedContest;
    expect(store.getState().adminDashboard.contest).toEqual(contestFields);
    expect(store.getState().adminDashboard.members).toEqual(members);
    expect(store.getState().adminDashboard.problems).toEqual(problems);
    expect(store.getState().contest).toEqual(updatedContest);
  });

  it("show toast on force start failure", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    (Composition.contestWriter.forceStart as jest.Mock).mockRejectedValue(
      new Error("Force start failed"),
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.NOT_STARTED,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("force-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[1],
      );
    });

    expect(Composition.contestWriter.forceStart).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().error).toHaveBeenCalled();
  });

  it("force end contest", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    const updatedContest = MockContestWithMembersAndProblemsDTO();
    (Composition.contestWriter.forceEnd as jest.Mock).mockResolvedValue(
      updatedContest,
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.IN_PROGRESS,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    const { store } = await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("force-toggle-button")).toHaveTextContent(
      "Force End",
    );
    await act(async () => {
      fireEvent.click(screen.getByTestId("force-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[1],
      );
    });

    expect(Composition.contestWriter.forceEnd).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().success).toHaveBeenCalled();
    const { members, problems, ...contestFields } = updatedContest;
    expect(store.getState().adminDashboard.contest).toEqual(contestFields);
    expect(store.getState().adminDashboard.members).toEqual(members);
    expect(store.getState().adminDashboard.problems).toEqual(problems);
    expect(store.getState().contest).toEqual(updatedContest);
  });

  it("show toast on force end failure", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    (Composition.contestWriter.forceEnd as jest.Mock).mockRejectedValue(
      new Error("Force end failed"),
    );
    (useContestStatusWatcher as jest.Mock).mockReturnValue(
      ContestStatus.IN_PROGRESS,
    );

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("force-toggle-button"));
    });
    await act(async () => {
      fireEvent.click(
        screen.getAllByTestId("confirmation-dialog-confirm-button")[1],
      );
    });

    expect(Composition.contestWriter.forceEnd).toHaveBeenCalledWith(
      contest.id,
      contest.version,
    );
    expect(useToast().error).toHaveBeenCalled();
  });

  it("disables force button when contest has ended", async () => {
    const contest = MockContestWithMembersAndProblemsDTO();
    (useContestStatusWatcher as jest.Mock).mockReturnValue(ContestStatus.ENDED);

    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(
      <SettingsPageContestTab
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
        form={form.current}
      />,
    );

    expect(screen.getByTestId("force-toggle-button")).toBeDisabled();
  });

  describe("pause toggle", () => {
    const future = () => new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const past = () => new Date(Date.now() - 60 * 60 * 1000).toISOString();

    async function renderTab(
      contest: ReturnType<typeof MockContestWithMembersAndProblemsDTO>,
      status: ContestStatus,
    ) {
      (useContestStatusWatcher as jest.Mock).mockReturnValue(status);
      const { result: form } = await renderHookWithProviders(() =>
        useForm<SettingsFormType>(),
      );
      return renderWithProviders(
        <SettingsPageContestTab
          contest={contest}
          leaderboard={MockLeaderboardResponseDTO()}
          form={form.current}
        />,
      );
    }

    async function openAndConfirm() {
      await act(async () => {
        fireEvent.click(screen.getByTestId("pause-toggle-button"));
      });
      await act(async () => {
        fireEvent.click(
          screen.getAllByTestId("confirmation-dialog-confirm-button")[2],
        );
      });
    }

    it("pauses contest after confirmation", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: future(),
        pausedAt: undefined,
      });
      const updatedContest = MockContestWithMembersAndProblemsDTO({
        endAt: contest.endAt,
        pausedAt: new Date().toISOString(),
      });
      (Composition.contestWriter.pause as jest.Mock).mockResolvedValue(
        updatedContest,
      );
      const { store } = await renderTab(contest, ContestStatus.IN_PROGRESS);

      expect(screen.getByTestId("pause-toggle-button")).toHaveTextContent(
        "Pause",
      );
      await act(async () => {
        fireEvent.click(screen.getByTestId("pause-toggle-button"));
      });
      expect(
        screen.getAllByTestId("confirmation-dialog-title")[2],
      ).toHaveTextContent("Pause Confirmation");
      expect(
        screen.queryByTestId("resume-ended-warning"),
      ).not.toBeInTheDocument();
      expect(Composition.contestWriter.pause).not.toHaveBeenCalled();
      await act(async () => {
        fireEvent.click(
          screen.getAllByTestId("confirmation-dialog-confirm-button")[2],
        );
      });

      expect(Composition.contestWriter.pause).toHaveBeenCalledWith(
        contest.id,
        contest.version,
      );
      expect(useToast().success).toHaveBeenCalled();
      const { members, problems, ...contestFields } = updatedContest;
      expect(store.getState().adminDashboard.contest).toEqual(contestFields);
      expect(store.getState().adminDashboard.members).toEqual(members);
      expect(store.getState().adminDashboard.problems).toEqual(problems);
      expect(store.getState().contest).toEqual(updatedContest);
    });

    it("does not pause when the confirmation is cancelled", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: future(),
        pausedAt: undefined,
      });
      await renderTab(contest, ContestStatus.IN_PROGRESS);

      await act(async () => {
        fireEvent.click(screen.getByTestId("pause-toggle-button"));
      });
      await act(async () => {
        fireEvent.click(
          screen.getAllByTestId("confirmation-dialog-cancel-button")[2],
        );
      });

      expect(Composition.contestWriter.pause).not.toHaveBeenCalled();
    });

    it("shows toast on pause failure", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: future(),
        pausedAt: undefined,
      });
      (Composition.contestWriter.pause as jest.Mock).mockRejectedValue(
        new Error("Pause failed"),
      );
      await renderTab(contest, ContestStatus.IN_PROGRESS);

      await openAndConfirm();

      expect(Composition.contestWriter.pause).toHaveBeenCalledWith(
        contest.id,
        contest.version,
      );
      expect(useToast().error).toHaveBeenCalled();
    });

    it("resumes contest without warning when the end time is in the future", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: future(),
        pausedAt: new Date().toISOString(),
      });
      const updatedContest = MockContestWithMembersAndProblemsDTO({
        endAt: contest.endAt,
        pausedAt: undefined,
      });
      (Composition.contestWriter.resume as jest.Mock).mockResolvedValue(
        updatedContest,
      );
      const { store } = await renderTab(contest, ContestStatus.PAUSED);

      expect(screen.getByTestId("pause-toggle-button")).toHaveTextContent(
        "Resume",
      );
      await act(async () => {
        fireEvent.click(screen.getByTestId("pause-toggle-button"));
      });
      expect(
        screen.getAllByTestId("confirmation-dialog-title")[2],
      ).toHaveTextContent("Resume Confirmation");
      expect(
        screen.queryByTestId("resume-ended-warning"),
      ).not.toBeInTheDocument();
      await act(async () => {
        fireEvent.click(
          screen.getAllByTestId("confirmation-dialog-confirm-button")[2],
        );
      });

      expect(Composition.contestWriter.resume).toHaveBeenCalledWith(
        contest.id,
        contest.version,
      );
      expect(useToast().success).toHaveBeenCalled();
      expect(store.getState().contest).toEqual(updatedContest);
    });

    it("warns that resuming ends the contest when the end time has passed", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: past(),
        pausedAt: past(),
      });
      await renderTab(contest, ContestStatus.PAUSED);

      await act(async () => {
        fireEvent.click(screen.getByTestId("pause-toggle-button"));
      });

      expect(screen.getByTestId("resume-ended-warning")).toHaveTextContent(
        "The contest end time has already passed",
      );
      expect(Composition.contestWriter.resume).not.toHaveBeenCalled();
    });

    it("shows toast on resume failure", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: future(),
        pausedAt: new Date().toISOString(),
      });
      (Composition.contestWriter.resume as jest.Mock).mockRejectedValue(
        new Error("Resume failed"),
      );
      await renderTab(contest, ContestStatus.PAUSED);

      await openAndConfirm();

      expect(Composition.contestWriter.resume).toHaveBeenCalledWith(
        contest.id,
        contest.version,
      );
      expect(useToast().error).toHaveBeenCalled();
    });

    it.each([ContestStatus.NOT_STARTED, ContestStatus.ENDED])(
      "disables pause button when contest is %s",
      async (status) => {
        const contest = MockContestWithMembersAndProblemsDTO({
          pausedAt: undefined,
        });
        await renderTab(contest, status);

        expect(screen.getByTestId("pause-toggle-button")).toBeDisabled();
      },
    );

    it("allows freezing while the contest is paused", async () => {
      const contest = MockContestWithMembersAndProblemsDTO({
        endAt: future(),
        frozenAt: undefined,
        pausedAt: new Date().toISOString(),
      });
      await renderTab(contest, ContestStatus.PAUSED);

      expect(screen.getByTestId("freeze-toggle-button")).toBeEnabled();
      expect(screen.getByTestId("pause-toggle-button")).toBeEnabled();
      expect(screen.getByTestId("force-toggle-button")).toBeEnabled();
    });
  });
});
