import Joi from "joi";

import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";

export type SubmissionsResubmitAllFormType = {
  memberId: string;
  problemId: string;
  isOnlyFailed: boolean;
};

export class SubmissionsResubmitAllForm {
  static schema = Joi.object({
    memberId: Joi.string().allow(""),
    problemId: Joi.string().allow(""),
    isOnlyFailed: Joi.boolean(),
  });

  static getDefault(): SubmissionsResubmitAllFormType {
    return {
      memberId: "",
      problemId: "",
      isOnlyFailed: false,
    };
  }

  /**
   * Converts the form values to the request filters, an empty choice meaning every submission.
   */
  static toRequestDTO(
    data: SubmissionsResubmitAllFormType,
  ): ResubmitSubmissionsRequestDTO {
    return {
      memberId: data.memberId || null,
      problemId: data.problemId || null,
      status: data.isOnlyFailed ? SubmissionStatus.FAILED : null,
    };
  }
}
