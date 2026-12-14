import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { BalloonReader } from "@/port/input/usecase/balloon/BalloonReader";
import { BalloonWriter } from "@/port/input/usecase/balloon/BalloonWriter";
import { BalloonRepository } from "@/port/output/repository/BalloonRepository";

export class BalloonService implements BalloonReader, BalloonWriter {
  constructor(private readonly balloonRepository: BalloonRepository) {}

  async list(
    contestId: string,
    before?: string,
  ): Promise<BalloonResponseDTO[]> {
    return this.balloonRepository.list(contestId, before);
  }

  async deliver(
    contestId: string,
    balloonId: string,
    version: number,
  ): Promise<BalloonResponseDTO> {
    return this.balloonRepository.deliver(contestId, balloonId, version);
  }
}
