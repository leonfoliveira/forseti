import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { ContestService } from "@/service/ContestService";
import {
  MockAttachmentResponseDTO,
  MockContestResponseDTO,
  MockContestWithMembersAndProblemsDTO,
  MockUpdateContestRequestDTO,
} from "@/test/mock/response/MockDTOs";

describe("ContestService", () => {
  const repository = {
    update: jest.fn(),
    findBySlug: jest.fn(),
    freeze: jest.fn(),
    unfreeze: jest.fn(),
    pause: jest.fn(),
    resume: jest.fn(),
    forceStart: jest.fn(),
    forceEnd: jest.fn(),
  };
  const attachmentService = { upload: jest.fn() };
  const service = new ContestService(repository, attachmentService as never);

  beforeEach(() => {
    Object.values(repository).forEach((method) => method.mockReset());
    attachmentService.upload.mockReset();
  });

  it("uploads replacement problem files before updating the contest", async () => {
    const descriptionFile = new File(["description"], "description.md");
    const testCasesFile = new File(["cases"], "cases.zip", {
      type: "application/x-zip-compressed",
    });
    const uploadedDescription = MockAttachmentResponseDTO({ id: "new-desc" });
    const uploadedTestCases = MockAttachmentResponseDTO({ id: "new-cases" });
    const result = MockContestWithMembersAndProblemsDTO();
    attachmentService.upload
      .mockResolvedValueOnce(uploadedDescription)
      .mockResolvedValueOnce(uploadedTestCases);
    repository.update.mockResolvedValue(result);
    const input = MockUpdateContestRequestDTO();
    const update = {
      ...input,
      problems: [
        {
          ...input.problems[0],
          newDescription: descriptionFile,
          newTestCases: testCasesFile,
        },
      ],
    };

    await expect(service.update("contest-42", update)).resolves.toBe(result);

    expect(attachmentService.upload).toHaveBeenNthCalledWith(
      1,
      "contest-42",
      AttachmentContext.PROBLEM_DESCRIPTION,
      descriptionFile,
    );
    expect(attachmentService.upload).toHaveBeenNthCalledWith(
      2,
      "contest-42",
      AttachmentContext.PROBLEM_TEST_CASES,
      expect.any(File),
    );
    const uploadedFile = attachmentService.upload.mock.calls[1][2] as File;
    expect(uploadedFile.name).toBe("cases.zip");
    expect(uploadedFile.type).toBe("application/zip");
    expect(uploadedFile.size).toBe(testCasesFile.size);
    expect(repository.update).toHaveBeenCalledWith(
      "contest-42",
      expect.objectContaining({
        problems: [
          expect.objectContaining({
            description: uploadedDescription,
            testCases: uploadedTestCases,
          }),
        ],
      }),
    );
  });

  it("passes existing attachments through without uploading them again", async () => {
    const update = MockUpdateContestRequestDTO();
    const existing = update.problems[0];
    repository.update.mockResolvedValue(MockContestWithMembersAndProblemsDTO());

    await service.update("contest-42", {
      ...update,
      problems: [
        {
          ...existing,
          description: existing.description,
          testCases: existing.testCases,
        },
      ],
    });

    expect(attachmentService.upload).not.toHaveBeenCalled();
    expect(repository.update).toHaveBeenCalledWith(
      "contest-42",
      expect.objectContaining({
        problems: [
          expect.objectContaining({
            description: existing.description,
            testCases: existing.testCases,
          }),
        ],
      }),
    );
  });

  it.each([
    ["text/x-python", "text/x-python"],
    ["", "text/plain"],
    ["application/octet-stream", "text/plain"],
  ])(
    "uploads a new checker reported as %p as %p",
    async (reportedType, uploadedType) => {
      const checkerFile = new File(["exit(42)"], "checker.py", {
        type: reportedType,
      });
      const uploadedChecker = MockAttachmentResponseDTO({ id: "new-checker" });
      attachmentService.upload.mockResolvedValue(uploadedChecker);
      repository.update.mockResolvedValue(
        MockContestWithMembersAndProblemsDTO(),
      );
      const input = MockUpdateContestRequestDTO();

      await service.update("contest-42", {
        ...input,
        problems: [{ ...input.problems[0], newChecker: checkerFile }],
      });

      expect(attachmentService.upload).toHaveBeenCalledTimes(1);
      const [, context, file] = attachmentService.upload.mock.calls[0];
      expect(context).toBe(AttachmentContext.PROBLEM_CHECKER);
      expect((file as File).name).toBe("checker.py");
      expect((file as File).type).toBe(uploadedType);
      expect(repository.update).toHaveBeenCalledWith(
        "contest-42",
        expect.objectContaining({
          problems: [expect.objectContaining({ checker: uploadedChecker })],
        }),
      );
    },
  );

  it("keeps the existing checker, or none, when no new one is chosen", async () => {
    const checker = MockAttachmentResponseDTO({ id: "checker" });
    const input = MockUpdateContestRequestDTO();
    repository.update.mockResolvedValue(MockContestWithMembersAndProblemsDTO());
    const { checker: _, ...withoutChecker } = input.problems[0];

    await service.update("contest-42", {
      ...input,
      problems: [{ ...input.problems[0], checker }, withoutChecker],
    });

    expect(attachmentService.upload).not.toHaveBeenCalled();
    const problems = repository.update.mock.calls[0][1].problems;
    expect(problems[0].checker).toBe(checker);
    expect(problems[1].checker).toBeNull();
  });

  it("pause and resume contest", async () => {
    const updated = MockContestWithMembersAndProblemsDTO();
    repository.pause.mockResolvedValue(updated);
    repository.resume.mockResolvedValue(updated);

    await expect(service.pause("contest-42", 3)).resolves.toBe(updated);
    await expect(service.resume("contest-42", 3)).resolves.toBe(updated);
    expect(repository.pause).toHaveBeenCalledWith("contest-42", 3);
    expect(repository.resume).toHaveBeenCalledWith("contest-42", 3);
  });

  it("freeze and unfreeze contest", async () => {
    const updated = MockContestWithMembersAndProblemsDTO();
    repository.freeze.mockResolvedValue(updated);
    repository.unfreeze.mockResolvedValue(updated);

    await expect(service.freeze("contest-42", 3)).resolves.toBe(updated);
    await expect(service.unfreeze("contest-42", 3)).resolves.toBe(updated);
    expect(repository.freeze).toHaveBeenCalledWith("contest-42", 3);
    expect(repository.unfreeze).toHaveBeenCalledWith("contest-42", 3);
  });

  it("delegates contest lookup and force operations", async () => {
    const contest = MockContestResponseDTO();
    const updated = MockContestWithMembersAndProblemsDTO();
    repository.findBySlug.mockResolvedValue(contest);
    repository.forceStart.mockResolvedValue(updated);
    repository.forceEnd.mockResolvedValue(updated);

    await expect(service.findBySlug("spring-contest")).resolves.toBe(contest);
    await expect(service.forceStart("contest-42", 3)).resolves.toBe(updated);
    await expect(service.forceEnd("contest-42", 3)).resolves.toBe(updated);
    expect(repository.findBySlug).toHaveBeenCalledWith("spring-contest");
    expect(repository.forceStart).toHaveBeenCalledWith("contest-42", 3);
    expect(repository.forceEnd).toHaveBeenCalledWith("contest-42", 3);
  });
});
