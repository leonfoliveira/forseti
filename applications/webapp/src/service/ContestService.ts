import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { UpdateContestRequestDTO } from "@/port/dto/request/contest/UpdateContestRequestDTO";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { ContestReader } from "@/port/input/usecase/contest/ContestReader";
import {
  ContestWriter,
  UpdateContestInputDTO,
} from "@/port/input/usecase/contest/ContestWriter";
import { ContestRepository } from "@/port/output/repository/ContestRepository";
import { AttachmentService } from "@/service/AttachmentService";

const PROBLEM_TEST_CASES_CONTENT_TYPE = "application/zip";

export class ContestService implements ContestWriter, ContestReader {
  constructor(
    private readonly contestRepository: ContestRepository,
    private readonly attachmentService: AttachmentService,
  ) {}

  async update(contestId: string, inputDTO: UpdateContestInputDTO) {
    const request = {
      ...inputDTO,
      problems: await this.uploadFiles(contestId, inputDTO.problems),
    };
    return await this.contestRepository.update(contestId, request);
  }

  async findBySlug(slug: string): Promise<ContestResponseDTO> {
    return await this.contestRepository.findBySlug(slug);
  }

  async freeze(
    contestId: string,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.freeze(contestId);
  }

  async unfreeze(
    contestId: string,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.unfreeze(contestId);
  }

  async forceStart(
    contestId: string,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.forceStart(contestId);
  }

  async forceEnd(
    contestId: string,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.forceEnd(contestId);
  }

  /**
   * Upload problem files for the contest.
   *
   * @param contestId ID of the contest
   * @param problems List of problems to upload files for
   * @returns The RequestDTO with created attachments
   */
  private async uploadFiles(
    contestId: string,
    problems: UpdateContestInputDTO["problems"],
  ): Promise<UpdateContestRequestDTO["problems"]> {
    return await Promise.all(
      problems.map(async ({ newDescription, newTestCases, ...it }) => {
        const [description, testCases] = await Promise.all([
          newDescription
            ? await this.attachmentService.upload(
                contestId,
                AttachmentContext.PROBLEM_DESCRIPTION,
                newDescription,
              )
            : (it.description as AttachmentResponseDTO),
          newTestCases
            ? await this.attachmentService.upload(
                contestId,
                AttachmentContext.PROBLEM_TEST_CASES,
                // Browsers report zips with different types, but core accepts only application/zip.
                new File([newTestCases], newTestCases.name, {
                  type: PROBLEM_TEST_CASES_CONTENT_TYPE,
                }),
              )
            : (it.testCases as AttachmentResponseDTO),
        ]);

        return {
          ...it,
          description,
          testCases,
        };
      }),
    );
  }
}
