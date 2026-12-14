import { BusinessException } from "@/domain/exception/BusinessException";

export class ConflictException extends BusinessException {
  static readonly errorName = "ConflictException";

  constructor(message: string) {
    super(message);
    this.name = ConflictException.errorName;
  }
}
