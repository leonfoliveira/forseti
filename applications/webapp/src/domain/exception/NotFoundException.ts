import { BusinessException } from "@/domain/exception/BusinessException";

export class NotFoundException extends BusinessException {
  static readonly errorName = "NotFoundException";

  constructor(message: string) {
    super(message);
    this.name = NotFoundException.errorName;
  }
}
