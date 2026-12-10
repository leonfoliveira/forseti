import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { AuditorDashboardSlice } from "@/app/_lib/store/slice/dashboard/AuditorDashboardSlice";
import { ContestantDashboardSlice } from "@/app/_lib/store/slice/dashboard/ContestantDashboardSlice";
import { JudgeDashboardSlice } from "@/app/_lib/store/slice/dashboard/JudgeDashboardSlice";
import { SpectatorDashboardSlice } from "@/app/_lib/store/slice/dashboard/SpectatorDashboardSlice";
import { useAppDispatch } from "@/app/_lib/store/Store";

/**
 * Hook for resetting all dashboard slices to their initial state.
 * This is useful when switching between different user roles or when logging out, to ensure that stale data from a previous session does not persist.
 *
 * @returns An object containing the reset function.
 */
export function useDashboardReseter() {
  const dispatch = useAppDispatch();

  function reset() {
    dispatch(AdminDashboardSlice.actions.reset());
    dispatch(AuditorDashboardSlice.actions.reset());
    dispatch(ContestantDashboardSlice.actions.reset());
    dispatch(JudgeDashboardSlice.actions.reset());
    dispatch(SpectatorDashboardSlice.actions.reset());
  }

  return { reset };
}
