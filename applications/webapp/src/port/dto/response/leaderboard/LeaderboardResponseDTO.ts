import { LeaderboardRowResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardRowResponseDTO";

export type LeaderboardResponseDTO = {
  contestId: string;
  contestStartAt: string;
  isFrozen: boolean;
  rows: LeaderboardRowResponseDTO[];
};
