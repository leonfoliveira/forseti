import { AxiosClient } from "@/adapter/axios/AxiosClient";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { CreateSubmissionRequestDTO } from "@/port/dto/request/submission/CreateSubmissionRequestDTO";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";
import { SubmissionRepository } from "@/port/output/repository/SubmissionRepository";

export class AxiosSubmissionRepository implements SubmissionRepository {
  private basePath = (contestId: string) =>
    `/v1/contests/${contestId}/submissions`;

  constructor(private readonly axiosClient: AxiosClient) {}

  async create(
    contestId: string,
    request: CreateSubmissionRequestDTO,
  ): Promise<SubmissionWithCodeResponseDTO> {
    const response = await this.axiosClient.post<SubmissionWithCodeResponseDTO>(
      this.basePath(contestId),
      {
        data: request,
      },
    );
    return response.data;
  }

  async updateAnswer(
    contestId: string,
    submissionId: string,
    answer: SubmissionAnswer,
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO> {
    const response =
      await this.axiosClient.patch<SubmissionWithCodeAndExecutionsResponseDTO>(
        `${this.basePath(contestId)}/${submissionId}:update-answer`,
        {
          data: { answer, version },
        },
      );
    return response.data;
  }

  async resubmit(
    contestId: string,
    submissionId: string,
    version: number,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO> {
    const response =
      await this.axiosClient.patch<SubmissionWithCodeAndExecutionsResponseDTO>(
        `${this.basePath(contestId)}/${submissionId}:resubmit`,
        { data: { version } },
      );
    return response.data;
  }

  async resubmitAll(
    contestId: string,
    request: ResubmitSubmissionsRequestDTO,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]> {
    const response = await this.axiosClient.post<
      SubmissionWithCodeAndExecutionsResponseDTO[]
    >(`${this.basePath(contestId)}:resubmit`, {
      data: request,
    });
    return response.data;
  }

  async list(
    contestId: string,
    before?: string,
  ): Promise<SubmissionResponseDTO[]> {
    const response = await this.axiosClient.get<SubmissionResponseDTO[]>(
      `${this.basePath(contestId)}`,
      { params: before ? { before } : {} },
    );
    return response.data;
  }

  async listMine(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeResponseDTO[]> {
    const response = await this.axiosClient.get<
      SubmissionWithCodeResponseDTO[]
    >(`${this.basePath(contestId)}/mine`, { params: before ? { before } : {} });
    return response.data;
  }

  async listWithCode(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeResponseDTO[]> {
    const response = await this.axiosClient.get<
      SubmissionWithCodeResponseDTO[]
    >(`${this.basePath(contestId)}/with-code`, {
      params: before ? { before } : {},
    });
    return response.data;
  }

  async listFull(
    contestId: string,
    before?: string,
  ): Promise<SubmissionWithCodeAndExecutionsResponseDTO[]> {
    const response = await this.axiosClient.get<
      SubmissionWithCodeAndExecutionsResponseDTO[]
    >(`${this.basePath(contestId)}/full`, { params: before ? { before } : {} });
    return response.data;
  }
}
