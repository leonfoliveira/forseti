import { AxiosPrintRequestRepository } from "@/adapter/axios/repository/AxiosPrintRequestRepository";
import {
  MockCreatePrintRequestRequestDTO,
  MockPrintRequestResponseDTO,
  MockUpdateStatusPrintRequestRequestDTO,
} from "@/test/mock/response/MockDTOs";

describe("AxiosPrintRequestRepository", () => {
  it("creates a print request", async () => {
    const printRequest = MockPrintRequestResponseDTO();
    const client = {
      post: jest.fn().mockResolvedValue({ data: printRequest }),
    };
    const repository = new AxiosPrintRequestRepository(client as never);
    const request = MockCreatePrintRequestRequestDTO();

    await repository.create("contest-1", request);

    expect(client.post).toHaveBeenCalledWith(
      "/v1/contests/contest-1/print-requests",
      { data: request },
    );
  });

  it("updates the status of a print request", async () => {
    const printRequest = MockPrintRequestResponseDTO();
    const client = {
      patch: jest.fn().mockResolvedValue({ data: printRequest }),
    };
    const repository = new AxiosPrintRequestRepository(client as never);
    const request = MockUpdateStatusPrintRequestRequestDTO();

    await repository.updateStatus("contest-1", "print-request-1", request);

    expect(client.patch).toHaveBeenCalledWith(
      "/v1/contests/contest-1/print-requests/print-request-1/status",
      { data: request },
    );
  });

  it("list gets the page before the cursor", async () => {
    const page = [MockPrintRequestResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosPrintRequestRepository(client as never);

    await expect(repository.list("contest-1", "before-id")).resolves.toEqual(
      page,
    );
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/print-requests",
      { params: { before: "before-id" } },
    );
  });

  it("list gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosPrintRequestRepository(client as never);

    await repository.list("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/print-requests",
      { params: {} },
    );
  });
});
