import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { SubmissionService } from "@/service/SubmissionService";
import {
  MockAttachmentResponseDTO,
  MockSubmissionWithCodeResponseDTO,
} from "@/test/mock/response/MockDTOs";

describe("SubmissionService", () => {
  it("uploads submitted code and creates a submission using its attachment", async () => {
    const file = new File(["source"], "main.cpp", { type: "text/plain" });
    const attachment = MockAttachmentResponseDTO({ id: "code-upload" });
    const submission = MockSubmissionWithCodeResponseDTO();
    const attachmentService = {
      upload: jest.fn().mockResolvedValue(attachment),
    };
    const repository = {
      create: jest.fn().mockResolvedValue(submission),
      updateAnswer: jest.fn(),
      resubmit: jest.fn(),
      resubmitAll: jest.fn(),
      list: jest.fn(),
      listMine: jest.fn(),
      listWithCode: jest.fn(),
      listFull: jest.fn(),
    };
    const service = new SubmissionService(
      repository,
      attachmentService as never,
    );
    const input = {
      problemId: "problem-7",
      language: SubmissionLanguage.CPP_17,
      code: file,
    };

    await expect(service.create("contest-42", input)).resolves.toBe(submission);
    expect(attachmentService.upload).toHaveBeenCalledWith(
      "contest-42",
      AttachmentContext.SUBMISSION_CODE,
      file,
    );
    expect(repository.create).toHaveBeenCalledWith("contest-42", {
      ...input,
      code: attachment,
    });
  });

  it("delegates answer updates and resubmission", async () => {
    const submission = MockSubmissionWithCodeResponseDTO();
    const repository = {
      create: jest.fn(),
      updateAnswer: jest.fn().mockResolvedValue(submission),
      resubmit: jest.fn().mockResolvedValue(submission),
      resubmitAll: jest.fn().mockResolvedValue([submission]),
      list: jest.fn(),
      listMine: jest.fn(),
      listWithCode: jest.fn(),
      listFull: jest.fn(),
    };
    const service = new SubmissionService(repository, {
      upload: jest.fn(),
    } as never);

    await expect(
      service.updateAnswer(
        "contest-42",
        "submission-7",
        SubmissionAnswer.WRONG_ANSWER,
        3,
      ),
    ).resolves.toBe(submission);
    await expect(
      service.resubmit("contest-42", "submission-7", 3),
    ).resolves.toBe(submission);
    expect(repository.updateAnswer).toHaveBeenCalledWith(
      "contest-42",
      "submission-7",
      SubmissionAnswer.WRONG_ANSWER,
      3,
    );
    expect(repository.resubmit).toHaveBeenCalledWith(
      "contest-42",
      "submission-7",
      3,
    );

    const filters = { memberId: "member-1", status: SubmissionStatus.FAILED };
    await expect(service.resubmitAll("contest-42", filters)).resolves.toEqual([
      submission,
    ]);
    expect(repository.resubmitAll).toHaveBeenCalledWith("contest-42", filters);
  });

  it.each(["list", "listMine", "listWithCode", "listFull"] as const)(
    "delegates %s with the cursor",
    async (method) => {
      const page = [MockSubmissionWithCodeResponseDTO()];
      const repository = {
        create: jest.fn(),
        updateAnswer: jest.fn(),
        resubmit: jest.fn(),
        resubmitAll: jest.fn(),
        list: jest.fn(),
        listMine: jest.fn(),
        listWithCode: jest.fn(),
        listFull: jest.fn(),
        [method]: jest.fn().mockResolvedValue(page),
      };
      const service = new SubmissionService(
        repository as never,
        {
          upload: jest.fn(),
        } as never,
      );

      await expect(service[method]("contest-1", "before-id")).resolves.toBe(
        page,
      );
      expect(repository[method]).toHaveBeenCalledWith("contest-1", "before-id");
    },
  );
});
