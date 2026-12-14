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
const PROBLEM_CHECKER_CONTENT_TYPE_PREFIX = "text/";
const PROBLEM_CHECKER_FALLBACK_CONTENT_TYPE = "text/plain";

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
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.freeze(contestId, version);
  }

  async unfreeze(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.unfreeze(contestId, version);
  }

  async pause(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.pause(contestId, version);
  }

  async resume(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.resume(contestId, version);
  }

  async forceStart(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.forceStart(contestId, version);
  }

  async forceEnd(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO> {
    return await this.contestRepository.forceEnd(contestId, version);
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
      problems.map(
        async ({ newDescription, newTestCases, newChecker, ...it }) => {
          const [description, testCases, checker] = await Promise.all([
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
            newChecker
              ? await this.attachmentService.upload(
                  contestId,
                  AttachmentContext.PROBLEM_CHECKER,
                  // Browsers report source files with different types, or none, but core accepts only text/*.
                  newChecker.type.startsWith(
                    PROBLEM_CHECKER_CONTENT_TYPE_PREFIX,
                  )
                    ? newChecker
                    : new File([newChecker], newChecker.name, {
                        type: PROBLEM_CHECKER_FALLBACK_CONTENT_TYPE,
                      }),
                )
              : (it.checker ?? null),
          ]);

          return {
            ...it,
            description,
            testCases,
            checker,
          };
        },
      ),
    );
  }
}
