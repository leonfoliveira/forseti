import { Member } from "@/test/entity/Member";
import { Problem } from "@/test/entity/Problem";

export type Balloon = {
  member: Member;
  problem: Problem;
  status: BalloonStatus;
};

export enum BalloonStatus {
  PENDING = "Pending",
  DELIVERED = "Delivered",
}
