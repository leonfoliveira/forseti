import { strToU8, unzipSync, zipSync } from "fflate";

import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { ProblemLoader } from "@/util/ProblemLoader";

describe("ProblemLoader", () => {
  const zip = (entries: Record<string, string | object>) =>
    new File(
      [
        zipSync(
          Object.fromEntries(
            Object.entries(entries).map(([name, content]) => [
              name,
              strToU8(
                typeof content === "string" ? content : JSON.stringify(content),
              ),
            ]),
          ),
        ) as BlobPart,
      ],
      "problems.zip",
    );

  const readBytes = (file: File) =>
    new Promise<Uint8Array>((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.readAsArrayBuffer(file);
    });

  const readText = async (file: File) =>
    new TextDecoder().decode(await readBytes(file));

  const readZip = async (file: File) =>
    Object.fromEntries(
      Object.entries(unzipSync(await readBytes(file))).map(
        ([name, content]) => [name, new TextDecoder().decode(content)],
      ),
    );

  afterEach(() => jest.restoreAllMocks());

  it("loads a problem with every field", async () => {
    const [problem, ...rest] = await ProblemLoader.loadFromZip(
      zip({
        "A/problem.json": {
          title: "Sum",
          color: "#ff0000",
          timeLimitMs: 2000,
          memoryLimitMb: "256",
          statement: "./docs/sum statement.pdf",
          checker: {
            type: "CUSTOM",
            language: "JAVA_21",
            file: "checker/Checker.java",
          },
        },
        "A/docs/sum statement.pdf": "%PDF",
        "A/checker/Checker.java": "public class Checker {}",
        "A/tests/01.in": "1 2\n",
        "A/tests/02.in": "3 4\n",
        "A/other.txt": "ignored",
      }),
    );

    expect(rest).toEqual([]);
    expect(problem).toEqual({
      color: "#ff0000",
      title: "Sum",
      timeLimitMs: "2000",
      memoryLimitMb: "256",
      checkerType: ProblemCheckerType.CUSTOM,
      floatTolerance: "0.000001",
      checkerLanguage: SubmissionLanguage.JAVA_21,
      newDescription: [expect.any(File)],
      newTestCases: [expect.any(File)],
      newChecker: [expect.any(File)],
    });
    expect(problem.newDescription![0].name).toBe("sum statement.pdf");
    expect(problem.newDescription![0].type).toBe("application/pdf");
    expect(await readText(problem.newDescription![0])).toBe("%PDF");
    expect(problem.newChecker![0].name).toBe("Checker.java");
    expect(await readText(problem.newChecker![0])).toBe(
      "public class Checker {}",
    );
    expect(problem.newTestCases![0].name).toBe("tests.zip");
    expect(problem.newTestCases![0].type).toBe("application/zip");
    expect(await readZip(problem.newTestCases![0])).toEqual({
      "01.in": "1 2\n",
      "02.in": "3 4\n",
    });
  });

  it("loads defaults for missing fields and empty values for invalid ones", async () => {
    const [missing, invalid] = await ProblemLoader.loadFromZip(
      zip({
        "1/problem.json": {},
        "2/problem.json": {
          title: 1,
          color: 1,
          timeLimitMs: null,
          memoryLimitMb: "abc",
          statement: "missing.pdf",
          checker: { type: "OTHER", floatTolerance: 0.5 },
        },
      }),
    );

    expect(missing).toEqual({
      color: expect.stringMatching(/^#[0-9a-f]{6}$/i),
      title: "",
      timeLimitMs: "1000",
      memoryLimitMb: "1024",
      checkerType: ProblemCheckerType.TOKENS,
      floatTolerance: "0.000001",
      checkerLanguage: "",
      newDescription: [],
      newTestCases: [],
    });
    expect(invalid).toEqual({
      color: expect.any(String),
      title: "",
      timeLimitMs: "",
      memoryLimitMb: "abc",
      checkerType: "",
      floatTolerance: "0.5",
      checkerLanguage: "",
      newDescription: [],
      newTestCases: [],
    });
  });

  it("loads a CUSTOM checker without language and file as empty", async () => {
    const [problem] = await ProblemLoader.loadFromZip(
      zip({
        "A/problem.json": {
          checker: { type: "CUSTOM", language: "COBOL" },
        },
      }),
    );

    expect(problem.checkerLanguage).toBe("");
    expect(problem.newChecker).toEqual([]);
  });

  it("ignores the checker file and language of other checkers", async () => {
    const [problem] = await ProblemLoader.loadFromZip(
      zip({
        "A/problem.json": {
          checker: { type: "FLOAT", language: "CPP_17", file: "c.cpp" },
        },
        "A/c.cpp": "int main() {}",
      }),
    );

    expect(problem.checkerType).toBe(ProblemCheckerType.FLOAT);
    expect(problem.checkerLanguage).toBe("");
    expect(problem).not.toHaveProperty("newChecker");
  });

  it("does not give a PDF type to a statement of another kind", async () => {
    const [problem] = await ProblemLoader.loadFromZip(
      zip({
        "A/problem.json": { statement: "statement.txt" },
        "A/statement.txt": "text",
      }),
    );

    expect(problem.newDescription![0].type).toBe("");
  });

  it("orders problems by folder path, in a wrapper folder or at the root", async () => {
    const problems = await ProblemLoader.loadFromZip(
      zip({
        "contest/problem10/problem.json": { title: "Ten" },
        "contest/problem2/problem.json": { title: "Two" },
        "contest/problem2/tests/sub/1.in": "1",
        "__MACOSX/contest/problem2/._problem.json": "junk",
        "contest/problem2/tests/.DS_Store": "junk",
        "contest/problem2/tests/": "",
      }),
    );

    expect(problems.map((problem) => problem.title)).toEqual(["Two", "Ten"]);
    expect(await readZip(problems[0].newTestCases![0])).toEqual({
      "sub/1.in": "1",
    });

    const [root] = await ProblemLoader.loadFromZip(
      zip({ "problem.json": { title: "Root" } }),
    );
    expect(root.title).toBe("Root");
  });

  it("orders problems as ls -v lists their folders, level by level", async () => {
    const problems = await ProblemLoader.loadFromZip(
      zip({
        "b/problem.json": { title: "b" },
        "a10/problem.json": { title: "a10" },
        "B/problem.json": { title: "B" },
        "1/problem.json": { title: "1" },
        "01/problem.json": { title: "01" },
        "a2/problem.json": { title: "a2" },
        "a2/x/problem.json": { title: "a2/x" },
        "a/problem.json": { title: "a" },
        "problem.json": { title: "root" },
      }),
    );

    expect(problems.map((problem) => problem.title)).toEqual([
      "root",
      "01",
      "1",
      "B",
      "a",
      "a2",
      "a2/x",
      "a10",
      "b",
    ]);
  });

  it("rejects a file that is not a zip", async () => {
    await expect(
      ProblemLoader.loadFromZip(new File(["not a zip"], "problems.zip")),
    ).rejects.toThrow("Package is not a valid zip file");
  });

  it("rejects a file that cannot be read", async () => {
    jest
      .spyOn(FileReader.prototype, "readAsArrayBuffer")
      .mockImplementation(function (this: FileReader) {
        this.onerror?.(new ProgressEvent("error") as ProgressEvent<FileReader>);
      });

    await expect(ProblemLoader.loadFromZip(zip({}))).rejects.toThrow(
      "Failed to read package file",
    );
  });

  it("rejects a package without problem.json", async () => {
    await expect(
      ProblemLoader.loadFromZip(zip({ "A/statement.pdf": "%PDF" })),
    ).rejects.toThrow("Package has no problem.json");
  });

  it("rejects a problem.json that is not valid JSON", async () => {
    await expect(
      ProblemLoader.loadFromZip(zip({ "A/problem.json": "{" })),
    ).rejects.toThrow("A/problem.json is not valid JSON");
  });

  it("rejects a problem.json that is not an object", async () => {
    await expect(
      ProblemLoader.loadFromZip(zip({ "A/problem.json": "[]" })),
    ).rejects.toThrow("A/problem.json must be a JSON object");
  });
});
