import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";

export type LeaderboardRowResponseDTO = {
  overallRank: number;
  rank?: number;
  memberId: string;
  score: number;
  penalty: number;
  latestAcceptedMinute?: number;
  cells: LeaderboardCellResponseDTO[];
};
