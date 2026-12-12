import { AxiosAnnouncementRepository } from "@/adapter/axios/repository/AxiosAnnouncementRepository";
import {
  MockAnnouncementResponseDTO,
  MockCreateAnnouncementRequestDTO,
} from "@/test/mock/response/MockDTOs";

describe("AxiosAnnouncementRepository", () => {
  it("creates an announcement", async () => {
    const announcement = MockAnnouncementResponseDTO();
    const client = {
      post: jest.fn().mockResolvedValue({ data: announcement }),
    };
    const repository = new AxiosAnnouncementRepository(client as never);
    const request = MockCreateAnnouncementRequestDTO();

    await repository.create("contest-1", request);

    expect(client.post).toHaveBeenCalledWith(
      "/v1/contests/contest-1/announcements",
      { data: request },
    );
  });

  it("list gets the page before the cursor", async () => {
    const page = [MockAnnouncementResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosAnnouncementRepository(client as never);

    await expect(repository.list("contest-1", "before-id")).resolves.toEqual(
      page,
    );
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/announcements",
      { params: { before: "before-id" } },
    );
  });

  it("list gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosAnnouncementRepository(client as never);

    await repository.list("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/announcements",
      { params: {} },
    );
  });
});
