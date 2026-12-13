import { AnswerClarificationRequestDTO } from "@/port/dto/request/clarification/AnswerClarificationRequestDTO";
import { CreateClarificationRequestDTO } from "@/port/dto/request/clarification/CreateClarificationRequestDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ClarificationReader } from "@/port/input/usecase/clarification/ClarificationReader";
import { ClarificationWriter } from "@/port/input/usecase/clarification/ClarificationWriter";
import { ClarificationRepository } from "@/port/output/repository/ClarificationRepository";

export class ClarificationService
  implements ClarificationWriter, ClarificationReader
{
  constructor(
    private readonly clarificationRepository: ClarificationRepository,
  ) {}

  async create(
    contestId: string,
    requestDTO: CreateClarificationRequestDTO,
  ): Promise<ClarificationResponseDTO> {
    return await this.clarificationRepository.create(contestId, requestDTO);
  }
  async answer(
    contestId: string,
    clarificationId: string,
    requestDTO: AnswerClarificationRequestDTO,
  ): Promise<ClarificationResponseDTO> {
    return await this.clarificationRepository.answer(
      contestId,
      clarificationId,
      requestDTO,
    );
  }
  async publish(
    contestId: string,
    clarificationId: string,
    version: number,
  ): Promise<ClarificationResponseDTO> {
    return await this.clarificationRepository.publish(
      contestId,
      clarificationId,
      version,
    );
  }

  async list(
    contestId: string,
    before?: string,
  ): Promise<ClarificationResponseDTO[]> {
    return this.clarificationRepository.list(contestId, before);
  }
}
