import type { Context } from "aws-lambda";
import { Composition } from "@/config/composition";
import { handler } from "@/function/cleanupUncommittedAttachments";

const result = {
  found: 1,
  deleted: 1,
  missing: 0,
  failed: 0,
  softDeleted: 1,
};

jest.mock("@/config/composition", () => ({
  Composition: {
    logger: { setContext: jest.fn() },
    cleanupUncommittedAttachmentsUseCase: { execute: jest.fn() },
  },
}));

const mockComposition = Composition as unknown as {
  logger: { setContext: jest.Mock };
  cleanupUncommittedAttachmentsUseCase: { execute: jest.Mock };
};

describe("cleanupUncommittedAttachments handler", () => {
  it("sets the log context and runs the cleanup with the current time", async () => {
    mockComposition.cleanupUncommittedAttachmentsUseCase.execute.mockResolvedValue(
      result,
    );

    await expect(
      handler({}, { awsRequestId: "request-1" } as Context),
    ).resolves.toEqual(result);

    expect(mockComposition.logger.setContext).toHaveBeenCalledWith({
      function: "cleanupUncommittedAttachments",
      requestId: "request-1",
    });
    expect(
      mockComposition.cleanupUncommittedAttachmentsUseCase.execute,
    ).toHaveBeenCalledWith({ now: expect.any(Date) });
  });

  it("rethrows a failure", async () => {
    mockComposition.cleanupUncommittedAttachmentsUseCase.execute.mockRejectedValue(
      new Error("connection refused"),
    );

    await expect(
      handler({}, { awsRequestId: "request-2" } as Context),
    ).rejects.toThrow("connection refused");
  });
});
