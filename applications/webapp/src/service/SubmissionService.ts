import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import {
  CreateSubmissionInputDTO,
  SubmissionWriter,
} from "@/port/input/usecase/submission/SubmissionWriter";
import { SubmissionRepository } from "@/port/output/repository/SubmissionRepository";
import { AttachmentService } from "@/service/AttachmentService";

export class SubmissionService implements SubmissionWriter {
  constructor(
    private readonly submissionRepository: SubmissionRepository,
    private readonly attachmentService: AttachmentService,
  ) {}

  async create(
    contestId: string,
    inputDTO: CreateSubmissionInputDTO,
  ): Promise<SubmissionWithCodeResponseDTO> {
    const attachment = await this.attachmentService.upload(
      contestId,
      AttachmentContext.SUBMISSION_CODE,
      inputDTO.code,
    );
    return await this.submissionRepository.create(contestId, {
      ...inputDTO,
      code: attachment,
    });
  }

  async updateAnswer(
    contestId: string,
    submissionId: string,
    answer: SubmissionAnswer,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO> {
    return await this.submissionRepository.updateAnswer(
      contestId,
      submissionId,
      answer,
    );
  }

  async resubmit(
    contestId: string,
    submissionId: string,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO> {
    return await this.submissionRepository.resubmit(contestId, submissionId);
  }

  async resubmitAll(
    contestId: string,
    filters: ResubmitSubmissionsRequestDTO,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]> {
    return await this.submissionRepository.resubmitAll(contestId, filters);
  }
}
