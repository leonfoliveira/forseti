import { act, fireEvent, screen } from "@testing-library/react";
import React from "react";
import { useNavigate } from "react-router-dom";

import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useToast } from "@/app/_lib/hook/useToast";
import { SettingsForm } from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { SettingsPage } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPage";
import { Composition } from "@/config/composition";
import { routes } from "@/config/routes";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { ConflictException } from "@/domain/exception/ConflictException";
import {
  MockAdminDashboardResponseDTO,
  MockContestResponseDTO,
  MockContestWithMembersAndProblemsDTO,
  MockLeaderboardResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";
import { PaginationUtil } from "@/util/PaginationUtil";

jest.mock(
  "@/app/[slug]/(dashboard)/_common/settings/SettingsPageContestTab",
  () => ({
    SettingsPageContestTab: () => (
      <div data-testid="contest-settings">Contest fields</div>
    ),
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/_common/settings/SettingsPageProblemsTab",
  () => ({
    SettingsPageProblemsTab: () => (
      <div data-testid="problem-settings">Problem fields</div>
    ),
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/_common/settings/SettingsPageMembersTab",
  () => ({
    SettingsPageMembersTab: () => (
      <div data-testid="member-settings">Member fields</div>
    ),
  }),
);
jest.mock("@/app/_lib/component/shadcn/tabs", () => {
  const { createContext, useContext } = jest.requireActual("react");
  const TabsContext = createContext(undefined);
  return {
    Tabs: ({ children, onValueChange }: any) => (
      <TabsContext.Provider value={onValueChange}>
        <div>{children}</div>
      </TabsContext.Provider>
    ),
    TabsList: ({ children }: any) => <div>{children}</div>,
    TabsTrigger: ({ children, value, ...props }: any) => {
      const onValueChange = useContext(TabsContext);
      return (
        <button type="button" {...props} onClick={() => onValueChange(value)}>
          {children}
        </button>
      );
    },
  };
});
jest.mock("@/app/_lib/hook/useContestStatusWatcher", () => ({
  useContestStatusWatcher: jest.fn(() => ContestStatus.IN_PROGRESS),
}));

describe("SettingsPage", () => {
  afterEach(() => {
    (useContestStatusWatcher as jest.Mock).mockImplementation(
      () => ContestStatus.IN_PROGRESS,
    );
  });

  it("warns that changes affect the contest while it is paused", async () => {
    (useContestStatusWatcher as jest.Mock).mockImplementation(
      () => ContestStatus.PAUSED,
    );

    await renderWithProviders(
      <SettingsPage
        contest={MockContestWithMembersAndProblemsDTO()}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: MockContestResponseDTO() },
    );

    expect(
      screen.getAllByText(
        "Contest is currently in progress. Changes may affect the ongoing contest.",
      ).length,
    ).toBeGreaterThan(0);
  });

  it("shows tabs and the contest settings panel initially", async () => {
    await renderWithProviders(
      <SettingsPage
        contest={MockContestWithMembersAndProblemsDTO()}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: MockContestResponseDTO() },
    );

    expect(
      screen.getByTestId("settings-contest-tab-trigger"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("settings-problems-tab-trigger"),
    ).toBeInTheDocument();
    expect(
      screen.getByTestId("settings-members-tab-trigger"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("contest-settings")).toBeInTheDocument();
  });

  it("shows the limits of the problems and members tabs at the end of the page", async () => {
    await renderWithProviders(
      <SettingsPage
        contest={MockContestWithMembersAndProblemsDTO()}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: MockContestResponseDTO() },
    );

    expect(screen.queryByTestId("problems-help")).not.toBeInTheDocument();
    expect(screen.queryByTestId("members-help")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("settings-problems-tab-trigger"));
    expect(screen.getByTestId("problem-settings")).toBeInTheDocument();
    expect(screen.getByTestId("problems-help")).toBeInTheDocument();
    expect(screen.getAllByTestId("settings-help-example")).toHaveLength(2);
    expect(screen.queryByTestId("members-help")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("settings-members-tab-trigger"));
    expect(screen.getByTestId("member-settings")).toBeInTheDocument();
    expect(screen.getByTestId("members-help")).toBeInTheDocument();
    expect(screen.getAllByTestId("settings-help-example")).toHaveLength(2);
    expect(screen.queryByTestId("problems-help")).not.toBeInTheDocument();
  });

  it("saves successfully", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      autoFreezeAt: undefined,
    });
    const updatedContest = MockContestWithMembersAndProblemsDTO({
      slug: contest.slug,
    });
    const dashboard = MockAdminDashboardResponseDTO();
    (Composition.contestWriter.update as jest.Mock).mockResolvedValueOnce(
      updatedContest,
    );
    (
      Composition.dashboardReader.getAdminDashboard as jest.Mock
    ).mockResolvedValueOnce(dashboard);

    const { store } = await renderWithProviders(
      <SettingsPage
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: contest },
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("save-settings-button"));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-dialog-confirm-button"));
    });

    expect(Composition.contestWriter.update).toHaveBeenCalledWith(contest.id, {
      ...SettingsForm.toInputDTO(
        SettingsForm.fromResponseDTO(contest),
        contest.version,
      ),
      startAt: contest.startAt,
    });
    // Core refuses an update made from an outdated version of the contest
    expect(
      (Composition.contestWriter.update as jest.Mock).mock.calls[0][1].version,
    ).toBe(contest.version);
    expect(store.getState().adminDashboard).toEqual({
      ...dashboard,
      hasMore: PaginationUtil.hasMoreOf(dashboard),
    });
    expect(store.getState().contest).toEqual(updatedContest);
    expect(useToast().success).toHaveBeenCalled();
  });

  it("redirects to new path if slug has changed", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      autoFreezeAt: undefined,
    });
    const updatedContest = MockContestWithMembersAndProblemsDTO({
      slug: "new-slug",
    });
    const dashboard = MockAdminDashboardResponseDTO();
    (Composition.contestWriter.update as jest.Mock).mockResolvedValueOnce(
      updatedContest,
    );
    (
      Composition.dashboardReader.getAdminDashboard as jest.Mock
    ).mockResolvedValueOnce(dashboard);

    await renderWithProviders(
      <SettingsPage
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: contest },
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("save-settings-button"));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-dialog-confirm-button"));
    });

    expect(useNavigate()).toHaveBeenCalledWith(
      routes.CONTEST_SETTINGS(updatedContest.slug),
    );
  });

  it("shows toast on save failure", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      autoFreezeAt: undefined,
    });
    (Composition.contestWriter.update as jest.Mock).mockRejectedValueOnce(
      new Error("Failed to update"),
    );

    await renderWithProviders(
      <SettingsPage
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: contest },
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("save-settings-button"));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-dialog-confirm-button"));
    });

    expect(useToast().error).toHaveBeenCalled();
  });

  it("asks to reload when the contest changed since it was opened", async () => {
    const contest = MockContestWithMembersAndProblemsDTO({
      autoFreezeAt: undefined,
    });
    (Composition.contestWriter.update as jest.Mock).mockRejectedValueOnce(
      new ConflictException("The contest was changed by someone else"),
    );

    await renderWithProviders(
      <SettingsPage
        contest={contest}
        leaderboard={MockLeaderboardResponseDTO()}
      />,
      { contest: contest },
    );

    await act(async () => {
      fireEvent.click(screen.getByTestId("save-settings-button"));
    });
    await act(async () => {
      fireEvent.click(screen.getByTestId("confirmation-dialog-confirm-button"));
    });

    expect(useToast().error).toHaveBeenCalledWith(
      "[slug].(dashboard)._common.settings.SettingsPage.saveConflict",
    );
  });
});
