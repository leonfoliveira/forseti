import type { Context } from "aws-lambda";
import { Composition } from "@/config/composition";
import { handler } from "@/function/exportContest";

const contestId = "11111111-1111-1111-1111-111111111111";
const result = {
  bucket: "core-bucket",
  key: "exports/final-20261212T102030Z.zip",
  rows: { contest: 1 },
  attachments: 3,
  missingAttachments: 0,
};

jest.mock("@/config/composition", () => ({
  Composition: {
    logger: { setContext: jest.fn() },
    exportContestUseCase: { execute: jest.fn() },
  },
}));

const mockComposition = Composition as unknown as {
  logger: { setContext: jest.Mock };
  exportContestUseCase: { execute: jest.Mock };
};

describe("exportContest handler", () => {
  beforeEach(() => jest.clearAllMocks());

  it("sets the log context and exports the contest with the current time", async () => {
    mockComposition.exportContestUseCase.execute.mockResolvedValue(result);

    await expect(
      handler(
        { contestId: contestId.toUpperCase() },
        { awsRequestId: "request-1" } as Context,
      ),
    ).resolves.toEqual(result);

    expect(mockComposition.logger.setContext).toHaveBeenCalledWith({
      function: "exportContest",
      requestId: "request-1",
    });
    expect(mockComposition.exportContestUseCase.execute).toHaveBeenCalledWith({
      contestId,
      now: expect.any(Date),
    });
  });

  it.each([null, {}, { contestId: 1 }, { contestId: "final" }])(
    "rejects the event %p",
    async (event) => {
      await expect(
        handler(event as never, { awsRequestId: "request-2" } as Context),
      ).rejects.toThrow('Expected an event like {"contestId": "<uuid>"}');
      expect(mockComposition.exportContestUseCase.execute).not.toHaveBeenCalled();
    },
  );

  it("rethrows a failure", async () => {
    mockComposition.exportContestUseCase.execute.mockRejectedValue(
      new Error("Contest not found"),
    );

    await expect(
      handler({ contestId }, { awsRequestId: "request-3" } as Context),
    ).rejects.toThrow("Contest not found");
  });
});
