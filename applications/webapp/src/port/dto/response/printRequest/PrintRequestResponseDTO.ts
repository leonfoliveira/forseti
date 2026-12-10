import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";

export type PrintRequestResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  memberId: string;
  attachment: AttachmentResponseDTO;
  status: PrintRequestStatus;
};
