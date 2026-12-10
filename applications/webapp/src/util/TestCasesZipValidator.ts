import { unzipSync } from "fflate";

export const TEST_CASES_MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;

const ENTRY_PATTERN = /^([^/\\]+)\.(in|ans)$/;
const INPUT_ONLY_ENTRY_PATTERN = /^([^/\\]+)\.(in)$/;

export type TestCasesZipError =
  | "invalid-zip"
  | "empty"
  | "too-large"
  | "invalid-entries"
  | "duplicate-entries"
  | "incomplete-pairs"
  | "too-many"
  | "empty-files"
  | "not-text";

export type TestCasesZipResult =
  { count: number } | { error: TestCasesZipError; names: string[] };

export class TestCasesZipValidator {
  /**
   * Validates a test cases zip: every entry must be a `<name>.in` or
   * `<name>.ans` file at its root, every name must have both, and every file
   * must be non-empty UTF-8 text. Without `requireAnswers` (the CUSTOM
   * checker), every entry must be a `<name>.in` file. Resolves to the number
   * of test cases, or to the first error found with the names of the offending
   * entries. The zip may hold at most `maxUncompressedBytes` once extracted.
   */
  static async validate(
    file: File,
    maxCount: number,
    maxUncompressedBytes: number = TEST_CASES_MAX_UNCOMPRESSED_BYTES,
    requireAnswers: boolean = true,
  ): Promise<TestCasesZipResult> {
    const pattern = requireAnswers ? ENTRY_PATTERN : INPUT_ONLY_ENTRY_PATTERN;
    const content = await TestCasesZipValidator.read(file);
    if (content === null) {
      return { error: "invalid-zip", names: [] };
    }

    const names: string[] = [];
    let uncompressedBytes = 0;
    let files: Record<string, Uint8Array>;
    try {
      files = unzipSync(content, {
        filter(entry) {
          names.push(entry.name);
          uncompressedBytes += entry.originalSize;
          return uncompressedBytes <= maxUncompressedBytes;
        },
      });
    } catch {
      return { error: "invalid-zip", names: [] };
    }

    if (names.length === 0) {
      return { error: "empty", names: [] };
    }
    if (uncompressedBytes > maxUncompressedBytes) {
      return { error: "too-large", names: [] };
    }

    const invalidEntries = names.filter((name) => !pattern.test(name));
    if (invalidEntries.length > 0) {
      return { error: "invalid-entries", names: invalidEntries };
    }

    const duplicateEntries = names.filter(
      (name, index) => names.indexOf(name) !== index,
    );
    if (duplicateEntries.length > 0) {
      return { error: "duplicate-entries", names: duplicateEntries };
    }

    const extensionsByName = new Map<string, Set<string>>();
    for (const name of names) {
      const [, baseName, extension] = pattern.exec(name)!;
      const extensions = extensionsByName.get(baseName) ?? new Set<string>();
      extensions.add(extension);
      extensionsByName.set(baseName, extensions);
    }
    const incompletePairs = [...extensionsByName]
      .filter(([, extensions]) => requireAnswers && extensions.size < 2)
      .map(([baseName]) => baseName)
      .toSorted();
    if (incompletePairs.length > 0) {
      return { error: "incomplete-pairs", names: incompletePairs };
    }

    if (extensionsByName.size > maxCount) {
      return { error: "too-many", names: [] };
    }

    const sortedNames = names.toSorted();
    const emptyFiles = sortedNames.filter((name) => files[name].length === 0);
    if (emptyFiles.length > 0) {
      return { error: "empty-files", names: emptyFiles };
    }

    const nonTextFiles = sortedNames.filter(
      (name) => !TestCasesZipValidator.isText(files[name]),
    );
    if (nonTextFiles.length > 0) {
      return { error: "not-text", names: nonTextFiles };
    }

    return { count: extensionsByName.size };
  }

  private static read(file: File): Promise<Uint8Array | null> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => resolve(null);
      reader.readAsArrayBuffer(file);
    });
  }

  private static isText(content: Uint8Array): boolean {
    if (content.includes(0)) {
      return false;
    }
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(content);
      return true;
    } catch {
      return false;
    }
  }
}
