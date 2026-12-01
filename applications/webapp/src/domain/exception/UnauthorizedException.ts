import { BusinessException } from "@/domain/exception/BusinessException";

export class UnauthorizedException extends BusinessException {
  static readonly errorName = "UnauthorizedException";

  constructor(message: string) {
    super(message);
    this.name = UnauthorizedException.errorName;
  }
}
