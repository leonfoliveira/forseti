import { screen } from "@testing-library/dom";

import ClarificationsPage from "@/app/[slug]/(dashboard)/clarifications/ClarificationsPage";
import { MemberType } from "@/domain/enumerate/MemberType";
import { MockContestResponseDTO } from "@/test/mock/response/MockDTOs";
import { renderWithProviders } from "@/test/render-with-providers";

jest.mock(
  "@/app/[slug]/(dashboard)/clarifications/AdminClarificationsPage",
  () => ({
    AdminClarificationsPage: () => <span data-testid="admin-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/clarifications/ContestantClarificationsPage",
  () => ({
    ContestantClarificationsPage: () => <span data-testid="contestant-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/clarifications/SpectatorClarificationsPage",
  () => ({
    SpectatorClarificationsPage: () => <span data-testid="spectator-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/clarifications/JudgeClarificationsPage",
  () => ({
    JudgeClarificationsPage: () => <span data-testid="judge-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/clarifications/StaffClarificationsPage",
  () => ({
    StaffClarificationsPage: () => <span data-testid="staff-page" />,
  }),
);
jest.mock(
  "@/app/[slug]/(dashboard)/clarifications/AuditorClarificationsPage",
  () => ({
    AuditorClarificationsPage: () => <span data-testid="auditor-page" />,
  }),
);

describe("ClarificationsPage", () => {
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
      await renderWithProviders(<ClarificationsPage />, {
        session: { member: { type: memberType } },
        contest: MockContestResponseDTO(),
      } as any);

      expect(screen.getByTestId(expectedTestId)).toBeInTheDocument();
    },
  );
});
