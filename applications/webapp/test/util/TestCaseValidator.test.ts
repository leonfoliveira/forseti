import Papa from "papaparse";

import { TestCaseValidator } from "@/util/TestCaseValidator";

describe("TestCaseValidator", () => {
  describe("count", () => {
    it("counts non-empty rows", async () => {
      const file = new File(["a,b\nc,d\n\n"], "cases.csv");

      await expect(TestCaseValidator.count(file)).resolves.toBe(2);
    });

    it("resolves null on parse complete with errors", async () => {
      const parse = jest
        .spyOn(Papa, "parse")
        .mockImplementation((_file, config) => {
          (config as any).complete?.(
            { data: [], errors: [new Error("bad")], meta: {} as never },
            _file as never,
          );
          return undefined as never;
        });

      await expect(
        TestCaseValidator.count(new File(["csv"], "cases.csv")),
      ).resolves.toBeNull();
      parse.mockRestore();
    });

    it("resolves null on parse errors", async () => {
      const parse = jest
        .spyOn(Papa, "parse")
        .mockImplementation((_file, config) => {
          (config as any).error?.(new Error("Parse error"), _file as never);
          return undefined as never;
        });

      await expect(
        TestCaseValidator.count(new File(["csv"], "cases.csv")),
      ).resolves.toBeNull();
      parse.mockRestore();
    });
  });
});
