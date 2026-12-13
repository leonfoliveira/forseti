import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { SubmissionReader } from "@/port/input/usecase/submission/SubmissionReader";
import {
  CreateSubmissionInputDTO,
  SubmissionWriter,
} from "@/port/input/usecase/submission/SubmissionWriter";
import { SubmissionRepository } from "@/port/output/repository/SubmissionRepository";
import { AttachmentService } from "@/service/AttachmentService";

export class SubmissionService implements SubmissionWriter, SubmissionReader {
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
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO> {
    return await this.submissionRepository.updateAnswer(
      contestId,
      submissionId,
      answer,
      version,
    );
  }

  async resubmit(
    contestId: string,
    submissionId: string,
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO> {
    return await this.submissionRepository.resubmit(
      contestId,
      submissionId,
      version,
    );
  }

  async resubmitAll(
    contestId: string,
    filters: ResubmitSubmissionsRequestDTO,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]> {
    return await this.submissionRepository.resubmitAll(contestId, filters);
  }

  async list(
    contestId: string,
    before?: string,
  ): Promise<SubmissionResponseDTO[]> {
    return this.submissionRepository.list(contestId, before);
  }

  async listMine(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeResponseDTO[]> {
    return this.submissionRepository.listMine(contestId, before);
  }

  async listWithCode(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeResponseDTO[]> {
    return this.submissionRepository.listWithCode(contestId, before);
  }

  async listFull(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]> {
    return this.submissionRepository.listFull(contestId, before);
  }
}
