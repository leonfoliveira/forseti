import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { MemberType } from "@/domain/enumerate/MemberType";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";

export type UpdateContestRequestDTO = {
  /**
   * The version of the contest the update was made from; core refuses an outdated one with a conflict.
   */
  version: number;
  slug: string;
  title: string;
  languages: SubmissionLanguage[];
  startAt: string;
  endAt: string;
  autoFreezeAt?: string;
  ipCIDRs: string[];
  settings: {
    autoJudgeMode: AutoJudgeMode;
    isClarificationEnabled: boolean;
    isPrintRequestEnabled: boolean;
    isBalloonEnabled: boolean;
    isSpectatorEnabled: boolean;
  };
  members: {
    id?: string;
    type: MemberType;
    name: string;
    login: string;
    password?: string;
    ip?: string;
  }[];
  problems: {
    id?: string;
    letter: string;
    color: string;
    title: string;
    description: AttachmentResponseDTO;
    timeLimitMs: number;
    memoryLimitMb: number;
    testCases: AttachmentResponseDTO;
    checkerType: ProblemCheckerType;
    floatTolerance: number | null;
    checker: AttachmentResponseDTO | null;
    checkerLanguage: SubmissionLanguage | null;
  }[];
};
