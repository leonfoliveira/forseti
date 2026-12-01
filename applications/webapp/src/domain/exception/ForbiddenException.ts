import { BusinessException } from "@/domain/exception/BusinessException";

export class ForbiddenException extends BusinessException {
  static readonly errorName = "ForbiddenException";

  constructor(message: string) {
    super(message);
    this.name = ForbiddenException.errorName;
  }
}
