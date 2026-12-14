import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";

export type ContestResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  slug: string;
  title: string;
  languages: SubmissionLanguage[];
  startAt: string;
  endAt: string;
  autoFreezeAt?: string;
  frozenAt?: string;
  pausedAt?: string;
  ipCIDRs: string[];
  settings: {
    autoJudgeMode: AutoJudgeMode;
    isClarificationEnabled: boolean;
    isPrintRequestEnabled: boolean;
    isBalloonEnabled: boolean;
    isSpectatorEnabled: boolean;
  };
  version: number;
};
