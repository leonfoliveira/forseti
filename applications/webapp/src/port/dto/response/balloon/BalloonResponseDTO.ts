export type BalloonResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  memberId: string;
  problemId: string;
  submissionId: string;
  submittedAt: string;
  deliveredAt?: string | null;
};
