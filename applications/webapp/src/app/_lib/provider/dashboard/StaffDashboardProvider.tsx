import React, { useEffect } from "react";

import { DisconnectionBanner } from "@/app/_lib/component/feedback/DisconnectionBanner";
import { FreezeBanner } from "@/app/_lib/component/feedback/FreezeBanner";
import { ErrorPage } from "@/app/_lib/component/page/ErrorPage";
import { LoadingPage } from "@/app/_lib/component/page/LoadingPage";
import { useDashboardReseter } from "@/app/_lib/hook/useDashboardReseter";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { ContestSlice } from "@/app/_lib/store/slice/ContestSlice";
import { StaffDashboardSlice } from "@/app/_lib/store/slice/dashboard/StaffDashboardSlice";
import { useAppDispatch, useAppSelector } from "@/app/_lib/store/Store";
import { Composition } from "@/config/composition";
import { ListenerStatus } from "@/domain/enumerate/ListenerStatus";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { ContestUtil } from "@/util/ContestUtil";
import { Logger } from "@/util/Logger";

/**
 * Provider component for fetching staff dashboard data and setting up sse listeners.
 * Failures in setting up listeners will not cause the entire provider to fail, but will show a disconnection banner and attempt to reconnect.
 */
export function StaffDashboardProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = useAppSelector((state) => state.session);
  const contest = useAppSelector((state) => state.contest);
  const state = useLoadableState({ isLoading: true });
  const dispatch = useAppDispatch();
  const toast = useToast();
  const dashboardReseter = useDashboardReseter();

  const [listenerStatus, setListenerStatus] = React.useState<ListenerStatus>(
    ListenerStatus.DISCONNECTED,
  );

  useEffect(() => {
    async function fetchDashboardData() {
      Logger.debug("Fetching dashboard data");
      const data = await Composition.dashboardReader.getStaffDashboard(
        contest.id,
      );
      dispatch(StaffDashboardSlice.actions.set(data));
      Logger.debug("Successfully fetched dashboard data");
    }

    async function connectBroadcastListeners() {
      Logger.debug("Setting up sse listeners");

      try {
        await Composition.staffDashboardRoomListener.subscribe(
          contest.id,
          {
            LEADERBOARD_CELL_UPDATED: receiveLeaderboardCell,
            FROZEN_LEADERBOARD_CELL_UPDATED: receiveFrozenLeaderboardCell,
            SUBMISSION_CREATED: receiveSubmission,
            SUBMISSION_UPDATED: receiveSubmission,
            ANNOUNCEMENT_CREATED: receiveAnnouncement,
            CLARIFICATION_PUBLISHED: receiveClarificationPublished,
            CONTEST_UPDATED: receiveContestUpdated,
            CONTEST_FROZEN: receiveContestFrozen,
            CONTEST_UNFROZEN: receiveContestUnfrozen,
            PRINT_REQUEST_CREATED: receivePrintRequest,
            PRINT_REQUEST_UPDATED: receivePrintRequest,
          },
          () => setListenerStatus(ListenerStatus.FAILURE),
          () => setListenerStatus(ListenerStatus.CONNECTED),
        );

        Logger.debug("Successfully set up sse listeners");
        setListenerStatus(ListenerStatus.CONNECTED);
      } catch (error) {
        Logger.error("Failed to setup sse listeners:", error);
        setListenerStatus(ListenerStatus.FAILURE);
      }
    }

    async function disconnectBroadcastListeners() {
      Logger.debug("Disconnecting sse listeners");
      try {
        await Composition.staffDashboardRoomListener.unsubscribe();
        Logger.debug("Successfully disconnected sse listeners");
      } catch (error) {
        Logger.error("Failed to disconnect sse listeners:", error);
      }
    }

    async function init() {
      state.start();
      try {
        dashboardReseter.reset();
        await fetchDashboardData();
        await connectBroadcastListeners();
        state.finish();
        Logger.debug("Successfully initialized dashboard");
      } catch (error) {
        Logger.error("Failed to initialize dashboard:", error);
        await state.fail(error as Error);
      }
    }

    init();

    return () => {
      disconnectBroadcastListeners();
      setListenerStatus(ListenerStatus.DISCONNECTED);
    };
  }, [session, contest.id]);

  function receiveLeaderboardCell(leaderboard: LeaderboardCellResponseDTO) {
    Logger.debug("Received leaderboard cell update:", leaderboard);
    dispatch(StaffDashboardSlice.actions.mergeLeaderboard(leaderboard));
  }

  function receiveFrozenLeaderboardCell(
    leaderboard: LeaderboardCellResponseDTO,
  ) {
    Logger.debug("Received frozen leaderboard cell update:", leaderboard);
    dispatch(StaffDashboardSlice.actions.mergeFrozenLeaderboard(leaderboard));
  }

  function receiveSubmission(submission: SubmissionWithCodeResponseDTO) {
    Logger.debug("Received submission:", submission);
    dispatch(StaffDashboardSlice.actions.mergeSubmission(submission));
  }

  function receiveAnnouncement(announcement: AnnouncementResponseDTO) {
    Logger.debug("Received announcement:", announcement);
    dispatch(StaffDashboardSlice.actions.mergeAnnouncement(announcement));

    if (announcement.member.id !== session?.member.id) {
      toast.warning(
        "_lib.provider.dashboard.staffDashboardProvider.newAnnouncement",
        {
          text: announcement.text,
        },
      );
    }
  }

  function receiveClarificationPublished(
    clarification: ClarificationResponseDTO,
  ) {
    Logger.debug("Received clarification published:", clarification);
    dispatch(StaffDashboardSlice.actions.mergeClarification(clarification));
    toast.info(
      "_lib.provider.dashboard.staffDashboardProvider.clarificationPublished",
    );
  }

  function receiveContestUpdated(contest: ContestResponseDTO) {
    Logger.debug("Received contest updated:", contest);
    dispatch(StaffDashboardSlice.actions.setContest(contest));
    dispatch(ContestSlice.actions.set(contest));
  }

  function receiveContestFrozen(contest: ContestResponseDTO) {
    Logger.debug("Received contest frozen:", contest);
    dispatch(StaffDashboardSlice.actions.freeze(contest));
    toast.info("_lib.provider.dashboard.staffDashboardProvider.contestFrozen");
  }

  function receiveContestUnfrozen(data: {
    contest: ContestResponseDTO;
    leaderboard: LeaderboardResponseDTO;
    submissions: SubmissionWithCodeResponseDTO[];
  }) {
    Logger.debug("Received contest unfrozen");
    dispatch(StaffDashboardSlice.actions.unfreeze(data));
    toast.info(
      "_lib.provider.dashboard.staffDashboardProvider.contestUnfrozen",
    );
  }

  function receivePrintRequest(printRequest: PrintRequestResponseDTO) {
    Logger.debug("Received print request:", printRequest);
    dispatch(StaffDashboardSlice.actions.mergePrintRequest(printRequest));
  }

  if (state.isLoading) {
    return <LoadingPage />;
  }
  if (state.error) {
    return <ErrorPage />;
  }

  return (
    <>
      {ContestUtil.isFrozen(contest) && <FreezeBanner />}
      {listenerStatus === ListenerStatus.FAILURE && <DisconnectionBanner />}
      {children}
    </>
  );
}
