import { Member } from "@/test/entity/Member";

export type PrintRequest = {
  member: Member;
  filename: string;
  status: PrintRequestStatus;
};

export enum PrintRequestStatus {
  PENDING = "Pending",
  COMPLETED = "Completed",
  REFUSED = "Refused",
}
