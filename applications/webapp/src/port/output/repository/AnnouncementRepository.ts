import { CreateAnnouncementRequestDTO } from "@/port/dto/request/announcement/CreateAnnouncementRequestDTO";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";

export interface AnnouncementRepository {
  /**
   * Creates a new announcement.
   *
   * @param contestId The ID of the contest to which the announcement belongs.
   * @param requestDTO The data for creating the announcement.
   * @returns The created announcement.
   */
  create(
    contestId: string,
    requestDTO: CreateAnnouncementRequestDTO,
  ): Promise<AnnouncementResponseDTO>;

  /**
   * Lists the announcements of a contest, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  list(contestId: string, before?: string): Promise<AnnouncementResponseDTO[]>;
}
