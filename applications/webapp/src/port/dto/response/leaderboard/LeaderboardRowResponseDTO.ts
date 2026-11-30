import { MemberType } from "@/domain/enumerate/MemberType";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";

export type LeaderboardRowResponseDTO = {
  overallRank: number;
  rank?: number;
  memberId: string;
  memberName: string;
  memberType: MemberType;
  score: number;
  penalty: number;
  latestAcceptedMinute?: number;
  cells: LeaderboardCellResponseDTO[];
};
