
import { SettingsPage } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPage";
import { AdminSettingsPage } from "@/app/[slug]/(dashboard)/settings/AdminSettingsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import {
  MockAdminDashboardResponseDTO,
  MockMemberWithLoginResponseDTO,
} from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/[slug]/(dashboard)/_common/settings/SettingsPage", () => ({
  SettingsPage: jest.fn(),
}));

describe("AdminSettingsPage", () => {
  it("passes the contest with its members and problems, and the leaderboard from admin dashboard state", async () => {
    const baseDashboard = MockAdminDashboardResponseDTO();
    const root = MockMemberWithLoginResponseDTO({ type: MemberType.ROOT });
    const adminDashboard = {
      ...baseDashboard,
      members: [root, ...baseDashboard.members],
    };

    await renderWithProviders(<AdminSettingsPage />, {
      adminDashboard,
    });

    expect(SettingsPage).toHaveBeenCalledWith(
      expect.objectContaining({
        contest: {
          ...adminDashboard.contest,
          members: baseDashboard.members,
          problems: adminDashboard.problems,
        },
        leaderboard: adminDashboard.leaderboard,
      }),
      undefined,
    );
  });
});
