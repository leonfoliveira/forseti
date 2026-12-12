import { SubmissionLanguage } from "@/test/entity/Submission";

export type Contest = {
  slug: string;
  title: string;
  status: ContestStatus;
  startAt: string;
  endAt: string;
  languages: SubmissionLanguage[];
  ipCIDRs: string;
};

export enum ContestStatus {
  NOT_STARTED = "Not Started",
  IN_PROGRESS = "In Progress",
  PAUSED = "Paused",
  ENDED = "Ended",
}
