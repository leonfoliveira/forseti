import { unzipSync, zipSync } from "fflate";

import {
  PROBLEM_FLOAT_TOLERANCE_DEFAULT,
  PROBLEM_MEMORY_LIMIT_MAX_MB,
  SettingsFormType,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { ColorUtil } from "@/util/ColorUtil";
import { VersionSort } from "@/util/VersionSort";

type Problem = SettingsFormType["problems"][number];
type Entries = Record<string, Uint8Array>;

export const PROBLEM_PACKAGE_MANIFEST = "problem.json";
export const PROBLEM_PACKAGE_TESTS_FOLDER = "tests/";
export const PROBLEM_PACKAGE_TEST_CASES_FILENAME = "tests.zip";
const DEFAULT_TIME_LIMIT_MS = "1000";

/**
 * Utility class for loading problems from a problem package: a zip with one
 * folder per problem. Each folder holds a problem.json manifest, the files it
 * names (the PDF statement and, for the CUSTOM checker, the checker source)
 * and a tests folder with the <name>.in and <name>.ans files of the test cases.
 * Problems are ordered by their folders as `ls -v` lists them, the order in
 * which the autojudge runs test cases. The manifest is an object with
 * the title, color, timeLimitMs, memoryLimitMb and statement keys, and a
 * checker object with the type, floatTolerance, language and file keys.
 * Missing color, limits and checker type take the defaults of a new problem;
 * other missing or invalid values are loaded empty, for the form to report.
 */
export class ProblemLoader {
  /**
   * Load problems from a problem package.
   *
   * @param file The zip file to load problems from.
   * @returns A promise that resolves to an array of problem objects.
   * @throws An error if the file is not a zip, has no problem.json, or has a
   * problem.json that is not a JSON object.
   */
  static async loadFromZip(file: File): Promise<SettingsFormType["problems"]> {
    const entries = ProblemLoader.unzip(await ProblemLoader.readBytes(file));

    const folders = Object.keys(entries)
      .filter(
        (path) =>
          path === PROBLEM_PACKAGE_MANIFEST ||
          path.endsWith(`/${PROBLEM_PACKAGE_MANIFEST}`),
      )
      .map((path) => path.slice(0, -PROBLEM_PACKAGE_MANIFEST.length))
      .sort(ProblemLoader.compareFolders);

    if (folders.length === 0) {
      throw new Error(`Package has no ${PROBLEM_PACKAGE_MANIFEST}`);
    }

    return folders.map((folder) => ProblemLoader.toProblem(entries, folder));
  }

  /**
   * Compares two folder paths ending in "/" as `ls -v` orders the folders of
   * each level.
   */
  private static compareFolders(a: string, b: string): number {
    const aParts = a.split("/").slice(0, -1);
    const bParts = b.split("/").slice(0, -1);
    const length = Math.min(aParts.length, bParts.length);
    for (let i = 0; i < length; i++) {
      const result = VersionSort.compare(aParts[i], bParts[i]);
      if (result) {
        return result;
      }
    }
    return Math.sign(aParts.length - bParts.length);
  }

  private static readBytes(file: File): Promise<Uint8Array> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(new Uint8Array(reader.result as ArrayBuffer));
      reader.onerror = () => reject(new Error("Failed to read package file"));
      reader.readAsArrayBuffer(file);
    });
  }

  /**
   * Unzips the package, leaving out folders and the metadata files that some
   * zip tools add (__MACOSX/ and .DS_Store).
   */
  private static unzip(content: Uint8Array): Entries {
    let entries: Entries;
    try {
      entries = unzipSync(content);
    } catch {
      throw new Error("Package is not a valid zip file");
    }

    return Object.fromEntries(
      Object.entries(entries).filter(
        ([path]) =>
          !path.endsWith("/") &&
          !path.startsWith("__MACOSX/") &&
          ProblemLoader.basename(path) !== ".DS_Store",
      ),
    );
  }

  private static toProblem(entries: Entries, folder: string): Problem {
    const manifest = ProblemLoader.readManifest(entries, folder);
    const checker = ProblemLoader.asObject(manifest.checker) ?? {};

    const checkerType =
      checker.type === undefined
        ? ProblemCheckerType.TOKENS
        : ProblemLoader.enumValue(ProblemCheckerType, checker.type);
    const isCustom = checkerType === ProblemCheckerType.CUSTOM;

    return {
      color:
        typeof manifest.color === "string"
          ? manifest.color
          : ColorUtil.getRandom(),
      title: ProblemLoader.text(manifest.title),
      timeLimitMs: ProblemLoader.numeric(
        manifest.timeLimitMs,
        DEFAULT_TIME_LIMIT_MS,
      ),
      memoryLimitMb: ProblemLoader.numeric(
        manifest.memoryLimitMb,
        PROBLEM_MEMORY_LIMIT_MAX_MB.toString(),
      ),
      checkerType: checkerType as ProblemCheckerType,
      floatTolerance: ProblemLoader.numeric(
        checker.floatTolerance,
        PROBLEM_FLOAT_TOLERANCE_DEFAULT,
      ),
      checkerLanguage: isCustom
        ? (ProblemLoader.enumValue(SubmissionLanguage, checker.language) as
            SubmissionLanguage | "")
        : "",
      newDescription: ProblemLoader.file(
        entries,
        folder,
        manifest.statement,
        "application/pdf",
      ),
      newTestCases: ProblemLoader.testCases(entries, folder),
      ...(isCustom
        ? { newChecker: ProblemLoader.file(entries, folder, checker.file) }
        : {}),
    };
  }

  private static readManifest(
    entries: Entries,
    folder: string,
  ): Record<string, unknown> {
    const path = `${folder}${PROBLEM_PACKAGE_MANIFEST}`;
    let manifest: unknown;
    try {
      manifest = JSON.parse(new TextDecoder().decode(entries[path]));
    } catch {
      throw new Error(`${path} is not valid JSON`);
    }

    const object = ProblemLoader.asObject(manifest);
    if (!object) {
      throw new Error(`${path} must be a JSON object`);
    }
    return object;
  }

  /**
   * The file at a path of the manifest, relative to the problem's folder,
   * named after the last part of the path: a Java checker's file name must
   * match its public class. Empty when the path is missing or not in the
   * package, for the form to report the file as required.
   */
  private static file(
    entries: Entries,
    folder: string,
    path: unknown,
    pdfType?: string,
  ): File[] {
    if (typeof path !== "string") {
      return [];
    }
    const fullPath = `${folder}${path.replace(/^\.\//, "")}`;
    const content = entries[fullPath];
    if (!content) {
      return [];
    }

    const name = ProblemLoader.basename(fullPath);
    const type =
      pdfType && name.toLowerCase().endsWith(".pdf") ? pdfType : undefined;
    return [new File([content as BlobPart], name, type ? { type } : {})];
  }

  /**
   * Zips the tests folder of the problem as the test cases zip, keeping the
   * paths inside the folder, for the form to validate them.
   */
  private static testCases(entries: Entries, folder: string): File[] {
    const prefix = `${folder}${PROBLEM_PACKAGE_TESTS_FOLDER}`;
    const tests = Object.fromEntries(
      Object.entries(entries)
        .filter(([path]) => path.startsWith(prefix))
        .map(([path, content]) => [path.slice(prefix.length), content]),
    );
    if (Object.keys(tests).length === 0) {
      return [];
    }

    return [
      new File(
        [zipSync(tests) as BlobPart],
        PROBLEM_PACKAGE_TEST_CASES_FILENAME,
        { type: "application/zip" },
      ),
    ];
  }

  private static basename(path: string): string {
    return path.slice(path.lastIndexOf("/") + 1);
  }

  private static asObject(value: unknown): Record<string, unknown> | null {
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private static text(value: unknown): string {
    return typeof value === "string" ? value : "";
  }

  /** A number or numeric text as text; the default when missing. */
  private static numeric(value: unknown, fallback: string): string {
    if (value === undefined) {
      return fallback;
    }
    if (typeof value === "number") {
      return value.toString();
    }
    return ProblemLoader.text(value);
  }

  private static enumValue(
    enumeration: Record<string, string>,
    value: unknown,
  ): string {
    return typeof value === "string" &&
      Object.values(enumeration).includes(value)
      ? value
      : "";
  }
}
