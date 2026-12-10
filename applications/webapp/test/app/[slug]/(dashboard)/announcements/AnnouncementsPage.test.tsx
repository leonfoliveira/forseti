import { screen } from "@testing-library/dom";

import AnnouncementsPage from "@/app/[slug]/(dashboard)/announcements/AnnouncementsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/announcements/AdminAnnouncementsPage",
  () => ({
    AdminAnnouncementsPage: () => <span data-testid="admin-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/announcements/ContestantAnnouncementsPage",
  () => ({
    ContestantAnnouncementsPage: () => <span data-testid="contestant-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/announcements/SpectatorAnnouncementsPage",
  () => ({
    SpectatorAnnouncementsPage: () => <span data-testid="spectator-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/announcements/JudgeAnnouncementsPage",
  () => ({
    JudgeAnnouncementsPage: () => <span data-testid="judge-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/announcements/StaffAnnouncementsPage",
  () => ({
    StaffAnnouncementsPage: () => <span data-testid="staff-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/announcements/AuditorAnnouncementsPage",
  () => ({
    AuditorAnnouncementsPage: () => <span data-testid="auditor-page" />,
  }),
);

describe("AnnouncementsPage", () => {
  it.each([
    [MemberType.ROOT, "admin-page"],
    [MemberType.ADMIN, "admin-page"],
    [MemberType.JUDGE, "judge-page"],
    [MemberType.STAFF, "staff-page"],
    [MemberType.AUDITOR, "auditor-page"],
    [MemberType.CONTESTANT, "contestant-page"],
    [MemberType.UNOFFICIAL_CONTESTANT, "contestant-page"],
    [null, "spectator-page"],
  ])(
    "should render correct page for member type",
    async (memberType, expectedTestId) => {
      await renderWithProviders(<AnnouncementsPage />, {
        session: { member: { type: memberType } },
      } as any);

      expect(screen.getByTestId(expectedTestId)).toBeInTheDocument();
    },
  );
});
