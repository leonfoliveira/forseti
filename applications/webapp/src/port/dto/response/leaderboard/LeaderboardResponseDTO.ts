import { LeaderboardRowResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardRowResponseDTO";

export type LeaderboardResponseDTO = {
  isFrozen: boolean;
  rows: LeaderboardRowResponseDTO[];
};
