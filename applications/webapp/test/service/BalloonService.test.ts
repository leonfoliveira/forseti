import { BalloonService } from "@/service/BalloonService";
import { MockBalloonResponseDTO } from "@/test/mock/response/MockDTOs";

describe("BalloonService", () => {
  const balloon = MockBalloonResponseDTO();
  const repository = {
    list: jest.fn().mockResolvedValue([balloon]),
    deliver: jest.fn().mockResolvedValue(balloon),
  };
  const service = new BalloonService(repository);

  it("lists a page of the balloon queue", async () => {
    await expect(service.list("contest-1", "before-id")).resolves.toEqual([
      balloon,
    ]);
    expect(repository.list).toHaveBeenCalledWith("contest-1", "before-id");
  });

  it("delivers a balloon", async () => {
    await expect(service.deliver("contest-1", balloon.id, 2)).resolves.toBe(
      balloon,
    );
    expect(repository.deliver).toHaveBeenCalledWith("contest-1", balloon.id, 2);
  });
});
