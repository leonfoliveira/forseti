import { ServerException } from "@/domain/exception/ServerException";

export class ServiceUnavailableException extends ServerException {
  static readonly errorName = "ServiceUnavailableException";

  constructor(message: string) {
    super(message);
    this.name = ServiceUnavailableException.errorName;
  }
}
