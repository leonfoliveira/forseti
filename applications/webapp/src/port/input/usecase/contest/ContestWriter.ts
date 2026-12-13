import { UpdateContestRequestDTO } from "@/port/dto/request/contest/UpdateContestRequestDTO";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";

export type UpdateContestInputDTO = Omit<
  UpdateContestRequestDTO,
  "problems"
> & {
  problems: (Omit<
    UpdateContestRequestDTO["problems"][number],
    "description" | "testCases" | "checker"
  > & {
    description?: AttachmentResponseDTO;
    newDescription?: File;
    testCases?: AttachmentResponseDTO;
    newTestCases?: File;
    checker?: AttachmentResponseDTO | null;
    newChecker?: File;
  })[];
};

export interface ContestWriter {
  /**
   * Update contest details.
   *
   * @param contestId ID of the contest to be updated
   * @param inputDTO Data for updating the contest
   * @return The updated contest details
   */
  update(
    contestId: string,
    inputDTO: UpdateContestInputDTO,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;

  /**
   * Freeze the contest, preventing further submissions.
   *
   * @param contestId ID of the contest to freeze
   * @param version Version of the contest the action was taken from
   * @return The updated contest
   */
  freeze(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;

  /**
   * Unfreeze the contest, allowing submissions again.
   *
   * @param contestId ID of the contest to unfreeze
   * @param version Version of the contest the action was taken from
   * @return The updated contest
   */
  unfreeze(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;

  /**
   * Pause the contest, preventing submissions, clarifications and print requests.
   *
   * @param contestId ID of the contest to pause
   * @param version Version of the contest the action was taken from
   * @return The updated contest
   */
  pause(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;

  /**
   * Resume a paused contest. If its end time has passed, the contest ends.
   *
   * @param contestId ID of the contest to resume
   * @param version Version of the contest the action was taken from
   * @return The updated contest
   */
  resume(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;

  /**
   * Force start a contest immediately.
   *
   * @param contestId ID of the contest to start
   * @param version Version of the contest the action was taken from
   * @return The updated contest
   */
  forceStart(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;

  /**
   * Force end a contest immediately.
   *
   * @param contestId ID of the contest to end
   * @param version Version of the contest the action was taken from
   * @return The updated contest
   */
  forceEnd(
    contestId: string,
    version: number,
  ): Promise<ContestWithMembersAndProblemsResponseDTO>;
}
