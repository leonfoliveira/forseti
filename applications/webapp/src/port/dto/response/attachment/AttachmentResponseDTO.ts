import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";

export type AttachmentResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  filename: string;
  contentType: string;
  context: AttachmentContext;
  version: number;
};
