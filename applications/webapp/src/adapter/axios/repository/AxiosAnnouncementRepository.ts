import { AxiosClient } from "@/adapter/axios/AxiosClient";
import { CreateAnnouncementRequestDTO } from "@/port/dto/request/announcement/CreateAnnouncementRequestDTO";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { AnnouncementRepository } from "@/port/output/repository/AnnouncementRepository";

export class AxiosAnnouncementRepository implements AnnouncementRepository {
  private basePath = (contestId: string) =>
    `/v1/contests/${contestId}/announcements`;

  constructor(private readonly axiosClient: AxiosClient) {}

  async create(
    contestId: string,
    request: CreateAnnouncementRequestDTO,
  ): Promise<AnnouncementResponseDTO> {
    const response = await this.axiosClient.post<AnnouncementResponseDTO>(
      this.basePath(contestId),
      {
        data: request,
      },
    );
    return response.data;
  }

  async list(
    contestId: string,
    before?: string,
  ): Promise<AnnouncementResponseDTO[]> {
    const response = await this.axiosClient.get<AnnouncementResponseDTO[]>(
      `${this.basePath(contestId)}`,
      { params: before ? { before } : {} },
    );
    return response.data;
  }
}
