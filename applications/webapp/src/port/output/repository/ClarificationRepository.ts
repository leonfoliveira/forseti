import { AnswerClarificationRequestDTO } from "@/port/dto/request/clarification/AnswerClarificationRequestDTO";
import { CreateClarificationRequestDTO } from "@/port/dto/request/clarification/CreateClarificationRequestDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";

export interface ClarificationRepository {
  /**
   * Creates a new clarification for the specified contest.
   *
   * @param contestId The ID of the contest for which the clarification is being created.
   * @param requestDTO The data transfer object containing the details of the clarification request.
   */
  create(
    contestId: string,
    requestDTO: CreateClarificationRequestDTO,
  ): Promise<ClarificationResponseDTO>;

  /**
   * Answers an existing clarification for the specified contest.
   *
   * @param contestId The ID of the contest to which the clarification belongs.
   * @param clarificationId The ID of the clarification being answered.
   * @param requestDTO The data transfer object containing the details of the answer.
   */
  answer(
    contestId: string,
    clarificationId: string,
    requestDTO: AnswerClarificationRequestDTO,
  ): Promise<ClarificationResponseDTO>;

  /**
   * Publishes an existing clarification for the specified contest.
   *
   * @param contestId The ID of the contest to which the clarification belongs.
   * @param clarificationId The ID of the clarification being published.
   * @param version The version of the clarification it was published from.
   */
  publish(
    contestId: string,
    clarificationId: string,
    version: number,
  ): Promise<ClarificationResponseDTO>;

  /**
   * Lists the clarifications of a contest the current viewer can see, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  list(contestId: string, before?: string): Promise<ClarificationResponseDTO[]>;
}
