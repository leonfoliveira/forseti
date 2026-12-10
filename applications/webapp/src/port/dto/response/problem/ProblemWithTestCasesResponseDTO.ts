import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";

export type ProblemWithTestCasesResponseDTO = ProblemResponseDTO & {
  testCases: AttachmentResponseDTO;
  checkerType: ProblemCheckerType;
  floatTolerance: number | null;
  checker: AttachmentResponseDTO | null;
  checkerLanguage: SubmissionLanguage | null;
};
