import { AxiosClient } from "@/adapter/axios/AxiosClient";
import { UpdateContestRequestDTO } from "@/port/dto/request/contest/UpdateContestRequestDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { ContestRepository } from "@/port/output/repository/ContestRepository";

export class AxiosContestRepository implements ContestRepository {
  private basePath = "/v1/contests";

  constructor(private readonly axiosClient: AxiosClient) {}

  async update(
    contestId: string,
    requestDTO: UpdateContestRequestDTO,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.put<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}`,
        {
          data: requestDTO,
        },
      );
    return response.data;
  }

  async findBySlug(contestSlug: string): Promise<ContestResponseDTO> {
    const response = await this.axiosClient.get<ContestResponseDTO>(
      `${this.basePath}/slug/${contestSlug}`,
    );
    return response.data;
  }

  async freeze(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.patch<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}:freeze`,
        { data: { version } },
      );
    return response.data;
  }

  async unfreeze(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.patch<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}:unfreeze`,
        { data: { version } },
      );
    return response.data;
  }

  async pause(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.patch<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}:pause`,
        { data: { version } },
      );
    return response.data;
  }

  async resume(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.patch<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}:resume`,
        { data: { version } },
      );
    return response.data;
  }

  async forceStart(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.patch<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}:force-start`,
        { data: { version } },
      );
    return response.data;
  }

  async forceEnd(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    const response =
      await this.axiosClient.patch<ContestWithMembersAndProblemsResponseDTO>(
        `${this.basePath}/${contestId}:force-end`,
        { data: { version } },
      );
    return response.data;
  }
}
