import { AxiosClient } from "@/adapter/axios/AxiosClient";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { BalloonRepository } from "@/port/output/repository/BalloonRepository";

export class AxiosBalloonRepository implements BalloonRepository {
  private basePath = (contestId: string) =>
    `/v1/contests/${contestId}/balloons`;

  constructor(private readonly axiosClient: AxiosClient) {}

  async list(
    contestId: string,
    before?: string,
  ): Promise<BalloonResponseDTO[]> {
    const response = await this.axiosClient.get<BalloonResponseDTO[]>(
      this.basePath(contestId),
      { params: before ? { before } : {} },
    );
    return response.data;
  }

  async deliver(
    contestId: string,
    balloonId: string,
    version: number,
  ): Promise<BalloonResponseDTO> {
    const response = await this.axiosClient.patch<BalloonResponseDTO>(
      `${this.basePath(contestId)}/${balloonId}:deliver`,
      { data: { version } },
    );
    return response.data;
  }
}
