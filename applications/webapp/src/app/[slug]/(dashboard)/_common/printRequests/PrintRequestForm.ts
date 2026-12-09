import type { ParseKeys } from "i18next";
import Joi from "joi";

export type PrintRequestFormType = {
  file: File[];
};

export class PrintRequestForm {
  static schema = Joi.object({
    file: Joi.custom((value: File[], helpers) => {
      if (value.length === 0) {
        return helpers.error("file.required");
      }
      if (value[0].size > 10 * 1024 * 1024) {
        return helpers.error("file.too-large");
      }
      return value;
    })
      .required()
      .messages({
        "any.required":
          "[slug].(dashboard)._common.printRequests.PrintRequestForm.fileRequired",
        "file.required":
          "[slug].(dashboard)._common.printRequests.PrintRequestForm.fileRequired",
        "file.too-large":
          "[slug].(dashboard)._common.printRequests.PrintRequestForm.fileTooLarge",
      } as Record<string, ParseKeys>),
  });

  static getDefault(): PrintRequestFormType {
    return {
      file: "",
    } as unknown as PrintRequestFormType;
  }
}
