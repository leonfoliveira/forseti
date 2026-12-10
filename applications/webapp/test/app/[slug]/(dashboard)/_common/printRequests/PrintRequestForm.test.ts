import { PrintRequestForm } from "@/app/[slug]/(dashboard)/_common/printRequests/PrintRequestForm";

describe("PrintRequestForm", () => {
  it("validates correct data", () => {
    expect(
      PrintRequestForm.schema.validate({
        file: [new File(["code"], "main.cpp")],
      }).error,
    ).toBeUndefined();
  });

  it("requires a file", () => {
    expect(
      PrintRequestForm.schema.validate({ file: undefined }).error?.message,
    ).toContain(
      "[slug].(dashboard)._common.printRequests.PrintRequestForm.fileRequired",
    );
    expect(
      PrintRequestForm.schema.validate({ file: [] }).error?.message,
    ).toContain(
      "[slug].(dashboard)._common.printRequests.PrintRequestForm.fileRequired",
    );
  });

  it("rejects files larger than 10MB", () => {
    const file = new File(["code"], "main.cpp");
    Object.defineProperty(file, "size", { value: 10 * 1024 * 1024 + 1 });

    expect(
      PrintRequestForm.schema.validate({ file: [file] }).error?.message,
    ).toContain(
      "[slug].(dashboard)._common.printRequests.PrintRequestForm.fileTooLarge",
    );
  });

  it("returns default values", () => {
    expect(PrintRequestForm.getDefault()).toEqual({ file: "" });
  });
});
