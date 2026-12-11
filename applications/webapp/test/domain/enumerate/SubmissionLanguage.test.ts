import {
  isLanguageInGroup,
  languageGroups,
  SubmissionLanguage,
} from "@/domain/enumerate/SubmissionLanguage";

describe("SubmissionLanguage", () => {
  it("should place every language in exactly one group", () => {
    Object.values(SubmissionLanguage).forEach((language) => {
      const groups = languageGroups.filter((group) =>
        isLanguageInGroup(language, group),
      );
      expect(groups).toHaveLength(1);
    });
  });

  it("should not match a group that only prefixes the language name", () => {
    expect(isLanguageInGroup(SubmissionLanguage.C_17, "C")).toBe(true);
    expect(isLanguageInGroup(SubmissionLanguage.CPP_17, "C")).toBe(false);
    expect(isLanguageInGroup(SubmissionLanguage.CPP_17, "CPP")).toBe(true);
  });
});
