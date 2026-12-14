import { AxiosBalloonRepository } from "@/adapter/axios/repository/AxiosBalloonRepository";
import { MockBalloonResponseDTO } from "@/test/mock/response/MockDTOs";

describe("AxiosBalloonRepository", () => {
  it("lists the page before the cursor", async () => {
    const page = [MockBalloonResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosBalloonRepository(client as never);

    await expect(repository.list("contest-1", "before-id")).resolves.toEqual(
      page,
    );
    expect(client.get).toHaveBeenCalledWith("/v1/contests/contest-1/balloons", {
      params: { before: "before-id" },
    });
  });

  it("lists the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosBalloonRepository(client as never);

    await repository.list("contest-1");

    expect(client.get).toHaveBeenCalledWith("/v1/contests/contest-1/balloons", {
      params: {},
    });
  });

  it("delivers a balloon with its version", async () => {
    const balloon = MockBalloonResponseDTO();
    const client = { patch: jest.fn().mockResolvedValue({ data: balloon }) };
    const repository = new AxiosBalloonRepository(client as never);

    await expect(
      repository.deliver("contest-1", balloon.id, 4),
    ).resolves.toEqual(balloon);
    expect(client.patch).toHaveBeenCalledWith(
      `/v1/contests/contest-1/balloons/${balloon.id}:deliver`,
      { data: { version: 4 } },
    );
  });
});
