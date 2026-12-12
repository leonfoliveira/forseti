import { CreatePrintRequestRequestDTO } from "@/port/dto/request/printRequest/CreatePrintRequestRequestDTO";
import { UpdateStatusPrintRequestRequestDTO } from "@/port/dto/request/printRequest/UpdateStatusPrintRequestRequestDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";

export interface PrintRequestRepository {
  /**
   * Creates a new print request for a given contest.
   *
   * @param contestId The ID of the contest for which the print request is being created.
   * @param requestDTO The data transfer object containing the details of the print request.
   * @returns A promise that resolves to the created print request response DTO.
   */
  create(
    contestId: string,
    requestDTO: CreatePrintRequestRequestDTO,
  ): Promise<PrintRequestResponseDTO>;

  /**
   * Updates the status of an existing print request for a given contest.
   *
   * @param contestId The ID of the contest to which the print request belongs.
   * @param printRequestId The ID of the print request to be updated.
   * @param requestDTO The data transfer object containing the new status of the print request.
   * @returns A promise that resolves to the updated print request response DTO.
   */
  updateStatus(
    contestId: string,
    printRequestId: string,
    requestDTO: UpdateStatusPrintRequestRequestDTO,
  ): Promise<PrintRequestResponseDTO>;

  /**
   * Lists the print requests of a contest the current member can see, newest first, one page at a time.
   *
   * @param contestId ID of the contest
   * @param before ID of the oldest item already received, to get the page before it; omit for the newest page
   * @returns The items of the page, newest first
   */
  list(contestId: string, before?: string): Promise<PrintRequestResponseDTO[]>;
}
