export type LeaderboardCellResponseDTO = {
  memberId: string;
  problemId: string;
  problemLetter: string;
  problemColor: string;
  isAccepted: boolean;
  acceptedAt?: string;
  wrongSubmissions: number;
  judgingSubmissions: number;
  penalty: number;
};
