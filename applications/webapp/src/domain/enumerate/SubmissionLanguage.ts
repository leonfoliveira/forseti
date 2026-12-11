export enum SubmissionLanguage {
  C_17 = "C_17",
  CPP_17 = "CPP_17",
  JAVA_21 = "JAVA_21",
  KOTLIN_2 = "KOTLIN_2",
  PYTHON_312 = "PYTHON_312",
  NODE_22 = "NODE_22",
}

/**
 * Groups languages by their unversioned names (e.g., "CPP" for "CPP_17").
 */
export const languageGroups = ["C", "CPP", "JAVA", "KOTLIN", "PYTHON", "NODE"];

/**
 * Whether a language belongs to a group of `languageGroups`. The version
 * separator is part of the match, so "C" does not match "CPP_17".
 */
export function isLanguageInGroup(language: string, group: string): boolean {
  return language.startsWith(`${group}_`);
}
