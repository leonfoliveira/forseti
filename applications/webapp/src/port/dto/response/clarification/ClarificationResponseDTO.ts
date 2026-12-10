export type ClarificationResponseDTO = {
  id: string;
  createdAt: string;
  updatedAt: string;
  problemId?: string;
  memberId: string;
  text: string;
  answer?: {
    memberId: string;
    text: string;
    createdAt: string;
  };
  isPublic: boolean;
  version: number;
};
