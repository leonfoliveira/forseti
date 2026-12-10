import { screen } from "@testing-library/react";

import SettingsPage from "@/app/[slug]/(dashboard)/settings/SettingsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import { MockSessionResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock("@/app/[slug]/(dashboard)/settings/AdminSettingsPage", () => ({
  AdminSettingsPage: () => <div data-testid="admin-settings">Settings</div>,
}));

describe("SettingsPage", () => {
  it.each([MemberType.ROOT, MemberType.ADMIN])(
    "allows %s to view settings",
    async (type) => {
      await renderWithProviders(<SettingsPage />, {
        session: MockSessionResponseDTO({
          member: { id: "member-1", name: "Admin", type },
        }),
      });
      expect(screen.getByTestId("admin-settings")).toBeInTheDocument();
    },
  );

  it.each([
    MemberType.AUDITOR,
    MemberType.JUDGE,
    MemberType.STAFF,
    MemberType.CONTESTANT,
  ])("forbids %s from viewing settings", async (type) => {
    await renderWithProviders(<SettingsPage />, {
      session: MockSessionResponseDTO({
        member: { id: "member-1", name: "Member", type },
      }),
    });
    expect(screen.queryByTestId("admin-settings")).not.toBeInTheDocument();
    expect(screen.getByTestId("navigate")).toBeInTheDocument();
  });
});
