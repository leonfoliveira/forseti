export type LeaderboardCellResponseDTO = {
  memberId: string;
  problemId: string;
  isAccepted: boolean;
  acceptedAt?: string;
  wrongSubmissions: number;
  judgingSubmissions: number;
  penalty: number;
};
