import { AxiosSubmissionRepository } from "@/adapter/axios/repository/AxiosSubmissionRepository";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import {
  MockCreateSubmissionRequestDTO,
  MockSubmissionResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
  MockSubmissionWithCodeResponseDTO,
} from "@/test/mock/response/MockDTOs";

describe("AxiosSubmissionRepository", () => {
  it("creates a submission", async () => {
    const submission = MockSubmissionWithCodeResponseDTO();
    const client = { post: jest.fn().mockResolvedValue({ data: submission }) };
    const repository = new AxiosSubmissionRepository(client as never);
    const request = MockCreateSubmissionRequestDTO();

    await expect(repository.create("contest-42", request)).resolves.toBe(
      submission,
    );
    expect(client.post).toHaveBeenCalledWith(
      "/v1/contests/contest-42/submissions",
      { data: request },
    );
  });

  it("updates the answer for a submission", async () => {
    const submission = MockSubmissionWithCodeResponseDTO();
    const client = { patch: jest.fn().mockResolvedValue({ data: submission }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(
      repository.updateAnswer(
        "contest-42",
        "submission-9",
        SubmissionAnswer.ACCEPTED,
        7,
      ),
    ).resolves.toBe(submission);
    expect(client.patch).toHaveBeenCalledWith(
      "/v1/contests/contest-42/submissions/submission-9:update-answer",
      { data: { answer: SubmissionAnswer.ACCEPTED, version: 7 } },
    );
  });

  it("resubmits an existing submission", async () => {
    const submission = MockSubmissionWithCodeResponseDTO();
    const client = { patch: jest.fn().mockResolvedValue({ data: submission }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(
      repository.resubmit("contest-42", "submission-9", 7),
    ).resolves.toBe(submission);
    expect(client.patch).toHaveBeenCalledWith(
      "/v1/contests/contest-42/submissions/submission-9:resubmit",
      { data: { version: 7 } },
    );
  });

  it("resubmits the submissions matching the filters", async () => {
    const submissions = [MockSubmissionWithCodeResponseDTO()];
    const client = { post: jest.fn().mockResolvedValue({ data: submissions }) };
    const repository = new AxiosSubmissionRepository(client as never);
    const request = { problemId: "problem-1", status: SubmissionStatus.FAILED };

    await expect(repository.resubmitAll("contest-42", request)).resolves.toBe(
      submissions,
    );
    expect(client.post).toHaveBeenCalledWith(
      "/v1/contests/contest-42/submissions:resubmit",
      { data: request },
    );
  });

  it("list gets the page before the cursor", async () => {
    const page = [MockSubmissionResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(repository.list("contest-1", "before-id")).resolves.toEqual(
      page,
    );
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions",
      { params: { before: "before-id" } },
    );
  });

  it("list gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await repository.list("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions",
      { params: {} },
    );
  });

  it("listMine gets the page before the cursor", async () => {
    const page = [MockSubmissionWithCodeResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(
      repository.listMine("contest-1", "before-id"),
    ).resolves.toEqual(page);
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions/mine",
      { params: { before: "before-id" } },
    );
  });

  it("listMine gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await repository.listMine("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions/mine",
      { params: {} },
    );
  });

  it("listWithCode gets the page before the cursor", async () => {
    const page = [MockSubmissionWithCodeResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(
      repository.listWithCode("contest-1", "before-id"),
    ).resolves.toEqual(page);
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions/with-code",
      { params: { before: "before-id" } },
    );
  });

  it("listWithCode gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await repository.listWithCode("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions/with-code",
      { params: {} },
    );
  });

  it("listFull gets the page before the cursor", async () => {
    const page = [MockSubmissionWithCodeAndExecutionsResponseDTO()];
    const client = { get: jest.fn().mockResolvedValue({ data: page }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(
      repository.listFull("contest-1", "before-id"),
    ).resolves.toEqual(page);
    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions/full",
      { params: { before: "before-id" } },
    );
  });

  it("listFull gets the newest page without a cursor", async () => {
    const client = { get: jest.fn().mockResolvedValue({ data: [] }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await repository.listFull("contest-1");

    expect(client.get).toHaveBeenCalledWith(
      "/v1/contests/contest-1/submissions/full",
      { params: {} },
    );
  });
});
