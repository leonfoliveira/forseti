import { AxiosClarificationRepository } from "@/adapter/axios/repository/AxiosClarificationRepository";
import { MockClarificationResponseDTO } from "@/test/mock/response/MockDTOs";

describe("AxiosClarificationRepository", () => {
  it("should create a clarification", async () => {
    const clarification = MockClarificationResponseDTO();
    const client = {
      post: jest.fn().mockResolvedValue({ data: clarification }),
    };
    const repository = new AxiosClarificationRepository(client as never);

    await repository.create("contest-1", clarification);

    expect(client.post).toHaveBeenCalledWith(
      "/v1/contests/contest-1/clarifications",
      { data: clarification },
    );
  });

  it("should answer a clarification", async () => {
    const clarification = MockClarificationResponseDTO();
    const client = {
      patch: jest.fn().mockResolvedValue({ data: clarification }),
    };
    const repository = new AxiosClarificationRepository(client as never);

    await repository.answer("contest-1", clarification.id, clarification);

    expect(client.patch).toHaveBeenCalledWith(
      `/v1/contests/contest-1/clarifications/${clarification.id}/answer`,
      { data: clarification },
    );
  });

  it("should publish a clarification", async () => {
    const clarification = MockClarificationResponseDTO();
    const client = {
      patch: jest.fn().mockResolvedValue({ data: clarification }),
    };
    const repository = new AxiosClarificationRepository(client as never);

    await repository.publish("contest-1", clarification.id, 7);

    expect(client.patch).toHaveBeenCalledWith(
      `/v1/contests/contest-1/clarifications/${clarification.id}/publish`,
      { data: { version: 7 } },
    );
  });

  it("list gets the page before the cursor", async () => {
    const page = [MockClarificationResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosClarificationRepository(client as never);

    await expect(repository.list("contest-1", "before-id")).resolves.toEqual(
      page,
    );
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/clarifications",
      { params: { before: "before-id" } },
    );
  });

  it("list gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosClarificationRepository(client as never);

    await repository.list("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/clarifications",
      { params: {} },
    );
  });
});
