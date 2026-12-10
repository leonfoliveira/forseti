import { strToU8, zipSync } from "fflate";

import { TestCasesZipValidator } from "@/util/TestCasesZipValidator";

describe("TestCasesZipValidator", () => {
  const zip = (entries: Record<string, string | Uint8Array>) =>
    new File(
      [
        zipSync(
          Object.fromEntries(
            Object.entries(entries).map(([name, content]) => [
              name,
              typeof content === "string" ? strToU8(content) : content,
            ]),
          ),
        ) as BlobPart,
      ],
      "cases.zip",
    );

  const validate = (file: File, maxCount = 100) =>
    TestCasesZipValidator.validate(file, maxCount);

  afterEach(() => jest.restoreAllMocks());

  it("counts the test cases of a valid zip", async () => {
    await expect(
      validate(
        zip({
          "1.in": "1 2\n",
          "1.ans": "3\n",
          "case 10.in": "é\r\n",
          "case 10.ans": "x",
        }),
      ),
    ).resolves.toEqual({ count: 2 });
  });

  it("rejects a file that is not a zip", async () => {
    await expect(validate(new File(["1,2\n"], "cases.zip"))).resolves.toEqual({
      error: "invalid-zip",
      names: [],
    });
  });

  it("rejects a file that cannot be read", async () => {
    jest
      .spyOn(FileReader.prototype, "readAsArrayBuffer")
      .mockImplementation(function (this: FileReader) {
        this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>);
      });

    await expect(validate(zip({ "1.in": "1" }))).resolves.toEqual({
      error: "invalid-zip",
      names: [],
    });
  });

  it("rejects a zip without entries", async () => {
    await expect(validate(zip({}))).resolves.toEqual({
      error: "empty",
      names: [],
    });
  });

  describe("uncompressed size limit", () => {
    const maxUncompressedBytes = 1024;
    const half = new Uint8Array(maxUncompressedBytes / 2).fill(97);

    it("rejects a zip too large when uncompressed", async () => {
      await expect(
        TestCasesZipValidator.validate(
          zip({ "1.in": half, "1.ans": half, "2.in": "1" }),
          100,
          maxUncompressedBytes,
        ),
      ).resolves.toEqual({ error: "too-large", names: [] });
    });

    it("accepts a zip at the uncompressed size limit", async () => {
      await expect(
        TestCasesZipValidator.validate(
          zip({ "1.in": half, "1.ans": half }),
          100,
          maxUncompressedBytes,
        ),
      ).resolves.toEqual({ count: 1 });
    });
  });

  it("rejects entries that are not .in or .ans files at the root", async () => {
    await expect(
      validate(
        zip({
          "1.in": "1",
          "1.ans": "1",
          "notes.txt": "x",
          "dir/": new Uint8Array(),
          "dir/2.in": "1",
          "a\\2.in": "1",
          ".in": "1",
          "__MACOSX/._1.in": "x",
        }),
      ),
    ).resolves.toEqual({
      error: "invalid-entries",
      names: [
        "notes.txt",
        "dir/",
        "dir/2.in",
        "a\\2.in",
        ".in",
        "__MACOSX/._1.in",
      ],
    });
  });

  it("rejects duplicated entries", async () => {
    // fflate cannot write duplicates, so an entry is renamed in the bytes to a
    // name of the same length.
    const bytes = zipSync({
      "1.in": strToU8("1"),
      "1.iX": strToU8("1"),
      "1.ans": strToU8("1"),
    });
    const text = Array.from(bytes, (byte) => String.fromCharCode(byte))
      .join("")
      .replaceAll("1.iX", "1.in");
    const file = new File(
      [Uint8Array.from(text, (char) => char.charCodeAt(0)) as BlobPart],
      "cases.zip",
    );

    await expect(validate(file)).resolves.toEqual({
      error: "duplicate-entries",
      names: ["1.in"],
    });
  });

  it("rejects test cases without both files", async () => {
    await expect(
      validate(zip({ "2.in": "1", "1.ans": "1", "3.in": "1", "3.ans": "1" })),
    ).resolves.toEqual({ error: "incomplete-pairs", names: ["1", "2"] });
  });

  it("rejects more test cases than the maximum", async () => {
    const file = zip({ "1.in": "1", "1.ans": "1", "2.in": "1", "2.ans": "1" });

    await expect(validate(file, 2)).resolves.toEqual({ count: 2 });
    await expect(validate(file, 1)).resolves.toEqual({
      error: "too-many",
      names: [],
    });
  });

  it("rejects empty files", async () => {
    await expect(
      validate(zip({ "2.in": "", "2.ans": "1", "1.in": "1", "1.ans": "" })),
    ).resolves.toEqual({ error: "empty-files", names: ["1.ans", "2.in"] });
  });

  it("rejects files that are not UTF-8 text", async () => {
    await expect(
      validate(
        zip({
          "1.in": new Uint8Array([0xff, 0xfe]),
          "1.ans": "a\u0000b",
          "2.in": "1",
          "2.ans": "é",
        }),
      ),
    ).resolves.toEqual({ error: "not-text", names: ["1.ans", "1.in"] });
  });

  describe("without answers", () => {
    const validateInputs = (file: File) =>
      TestCasesZipValidator.validate(file, 100, undefined, false);

    it("counts the input files", async () => {
      await expect(
        validateInputs(zip({ "1.in": "1", "case 2.in": "2" })),
      ).resolves.toEqual({ count: 2 });
    });

    it("rejects answer files", async () => {
      await expect(
        validateInputs(zip({ "1.in": "1", "1.ans": "2" })),
      ).resolves.toEqual({ error: "invalid-entries", names: ["1.ans"] });
    });
  });
});
