import type { CreateAnnouncementRequestDTO } from "@/port/dto/request/announcement/CreateAnnouncementRequestDTO";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { AnnouncementReader } from "@/port/input/usecase/announcement/AnnouncementReader";
import type { AnnouncementWriter } from "@/port/input/usecase/announcement/AnnouncementWriter";
import { AnnouncementRepository } from "@/port/output/repository/AnnouncementRepository";

export class AnnouncementService
  implements AnnouncementWriter, AnnouncementReader
{
  constructor(
    private readonly announcementRepository: AnnouncementRepository,
  ) {}

  async create(contestId: string, requestDTO: CreateAnnouncementRequestDTO) {
    return this.announcementRepository.create(contestId, requestDTO);
  }

  async list(
    contestId: string,
    before?: string,
  ): Promise<AnnouncementResponseDTO[]> {
    return this.announcementRepository.list(contestId, before);
  }
}
