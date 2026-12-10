import { AxiosDashboardRepository } from "@/adapter/axios/repository/AxiosDashboardRepository";
import {
  MockAdminDashboardResponseDTO,
  MockAuditorDashboardResponseDTO,
  MockContestantDashboardResponseDTO,
  MockJudgeDashboardResponseDTO,
  MockSpectatorDashboardResponseDTO,
  MockStaffDashboardResponseDTO,
} from "@/test/mock/response/MockDTOs";

describe("AxiosDashboardRepository", () => {
  it.each([
    ["admin", "getAdminDashboard", MockAdminDashboardResponseDTO()],
    ["judge", "getJudgeDashboard", MockJudgeDashboardResponseDTO()],
    ["staff", "getStaffDashboard", MockStaffDashboardResponseDTO()],
    ["auditor", "getAuditorDashboard", MockAuditorDashboardResponseDTO()],
    [
      "contestant",
      "getContestantDashboard",
      MockContestantDashboardResponseDTO(),
    ],
    ["spectator", "getSpectatorDashboard", MockSpectatorDashboardResponseDTO()],
  ] as const)("gets the %s dashboard", async (role, method, dashboard) => {
    const client = { get: jest.fn().mockResolvedValue({ data: dashboard }) };
    const repository = new AxiosDashboardRepository(client as never);

    await expect(repository[method]("contest-42")).resolves.toBe(dashboard);
    expect(client.get).toHaveBeenCalledWith(
      `/v1/contests/contest-42/dashboard/${role}`,
    );
  });
});
