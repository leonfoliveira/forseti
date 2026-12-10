import { MemberType } from "@/domain/enumerate/MemberType";

export type SessionResponseDTO = {
  id: string;
  contestId?: string;
  member: {
    id: string;
    name: string;
    type: MemberType;
  };
  csrfToken: string;
  expiresAt: string;
};
