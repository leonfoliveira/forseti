import { AxiosSubmissionRepository } from "@/adapter/axios/repository/AxiosSubmissionRepository";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import {
  MockCreateSubmissionRequestDTO,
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
      ),
    ).resolves.toBe(submission);
    expect(client.patch).toHaveBeenCalledWith(
      "/v1/contests/contest-42/submissions/submission-9:update-answer",
      { data: { answer: SubmissionAnswer.ACCEPTED } },
    );
  });

  it("resubmits an existing submission", async () => {
    const submission = MockSubmissionWithCodeResponseDTO();
    const client = { patch: jest.fn().mockResolvedValue({ data: submission }) };
    const repository = new AxiosSubmissionRepository(client as never);

    await expect(
      repository.resubmit("contest-42", "submission-9"),
    ).resolves.toBe(submission);
    expect(client.patch).toHaveBeenCalledWith(
      "/v1/contests/contest-42/submissions/submission-9:resubmit",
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
});
