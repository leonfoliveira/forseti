import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";

export type PrintRequestResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  member: MemberResponseDTO;
  attachment: AttachmentResponseDTO;
  status: PrintRequestStatus;
};
