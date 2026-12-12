import { mock } from "jest-mock-extended";
import { v4 as uuidv4 } from "uuid";

import { AnnouncementRepository } from "@/port/output/repository/AnnouncementRepository";
import { AnnouncementService } from "@/service/AnnouncementService";
import {
  MockAnnouncementResponseDTO,
  MockCreateAnnouncementRequestDTO,
} from "@/test/mock/response/MockDTOs";

describe("AnnouncementService", () => {
  const announcementRepository = mock<AnnouncementRepository>();

  const sut = new AnnouncementService(announcementRepository);

  const contestId = uuidv4();

  describe("create", () => {
    it("should call announcementRepository.create with the correct parameters", async () => {
      const inputDTO = MockCreateAnnouncementRequestDTO();
      const expectedResult = MockAnnouncementResponseDTO();
      announcementRepository.create.mockResolvedValue(expectedResult);
      const result = await sut.create(contestId, inputDTO);
      expect(result).toEqual(expectedResult);
    });
  });

  describe("list", () => {
    it("should list the page before the cursor", async () => {
      const page = [MockAnnouncementResponseDTO()];
      announcementRepository.list.mockResolvedValue(page);

      await expect(sut.list(contestId, "before-id")).resolves.toEqual(page);
      expect(announcementRepository.list).toHaveBeenCalledWith(
        contestId,
        "before-id",
      );
    });
  });
});
