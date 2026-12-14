import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";

export type UpdateStatusPrintRequestRequestDTO = {
  version: number;
  status: PrintRequestStatus;
};
