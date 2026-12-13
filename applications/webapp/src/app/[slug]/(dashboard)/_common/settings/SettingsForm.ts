import { joiResolver } from "@hookform/resolvers/joi";
import type { ParseKeys } from "i18next";
import Joi from "joi";
import type { FieldErrors, Resolver } from "react-hook-form";

import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { MemberType } from "@/domain/enumerate/MemberType";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { UpdateContestInputDTO } from "@/port/input/usecase/contest/ContestWriter";
import { ArrayUtil } from "@/util/ArrayUtil";
import { DateTimeUtil } from "@/util/DateTimeUtil";
import { FormErrorMessage } from "@/util/FormErrorMessage";
import { ServerClock } from "@/util/ServerClock";
import {
  TestCasesZipError,
  TestCasesZipResult,
  TestCasesZipValidator,
} from "@/util/TestCasesZipValidator";

export const CONTEST_SLUG_MAX_LENGTH = 30;
export const CONTEST_TITLE_MAX_LENGTH = 200;
export const CONTEST_MEMBERS_MAX_COUNT = 500;
export const CONTEST_PROBLEMS_MAX_COUNT = 20;
export const PROBLEM_TITLE_MAX_LENGTH = 200;
export const PROBLEM_TIME_LIMIT_MAX_MS = 10_000;
export const PROBLEM_MEMORY_LIMIT_MAX_MB = 1024;
export const PROBLEM_TEST_CASES_MAX_COUNT = 100;
export const PROBLEM_FLOAT_TOLERANCE_MAX = 1;
// Smallest tolerance reached with the arrow keys; smaller values can be typed.
export const PROBLEM_FLOAT_TOLERANCE_STEP_FLOOR = 1e-12;
export const PROBLEM_FLOAT_TOLERANCE_DEFAULT = "0.000001";
export const MEMBER_NAME_MAX_LENGTH = 50;
export const MEMBER_LOGIN_MAX_LENGTH = 30;
export const MEMBER_PASSWORD_MAX_LENGTH = 30;
export const ATTACHMENT_MAX_SIZE_BYTES = 10 * 1024 * 1024;
const TEST_CASES_LISTED_NAMES_MAX = 5;

const TEST_CASES_ERROR_MESSAGES: Record<TestCasesZipError, ParseKeys> = {
  "invalid-zip":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesInvalidZip",
  empty:
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesEmpty",
  "too-large":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooLargeUncompressed",
  "invalid-entries":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesInvalidEntries",
  "duplicate-entries":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesDuplicateEntries",
  "incomplete-pairs":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesIncompletePairs",
  "too-many":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooMany",
  "empty-files":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesEmptyFiles",
  "not-text":
    "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesNotText",
};

export type SettingsFormType = {
  contest: {
    slug: string;
    title: string;
    languages: {
      [key in SubmissionLanguage]: boolean;
    };
    startAt: string;
    endAt: string;
    autoFreezeAt?: string;
    frozenAt?: string;
    ipCIDRs: string;
    settings: {
      autoJudgeMode: AutoJudgeMode;
      isClarificationEnabled: boolean;
      isPrintRequestEnabled: boolean;
      isBalloonEnabled: boolean;
      isSpectatorEnabled: boolean;
    };
  };
  problems: {
    _id?: string;
    color: string;
    title: string;
    description?: AttachmentResponseDTO;
    newDescription?: File[];
    timeLimitMs: string;
    memoryLimitMb: string;
    checkerType: ProblemCheckerType;
    floatTolerance: string;
    testCases?: AttachmentResponseDTO;
    newTestCases?: File[];
    checker?: AttachmentResponseDTO | null;
    newChecker?: File[];
    checkerLanguage: SubmissionLanguage | "";
  }[];
  members: {
    _id?: string;
    type: MemberType;
    name: string;
    login: string;
    password?: string;
    ip?: string;
  }[];
};

export class SettingsForm {
  static readonly FORBIDDEN_SLUGS = ["assets", "error", "locales", "public"];

  static schema = (contestStatus: ContestStatus) =>
    Joi.object({
      contest: Joi.object({
        slug: Joi.string()
          .min(1)
          .max(CONTEST_SLUG_MAX_LENGTH)
          .pattern(/^[a-zA-Z0-9-]+$/)
          .invalid(...SettingsForm.FORBIDDEN_SLUGS)
          .insensitive()
          .required()
          .messages({
            "any.required":
              "[slug].(dashboard)._common.settings.SettingsForm.slugRequired",
            "string.empty":
              "[slug].(dashboard)._common.settings.SettingsForm.slugRequired",
            "string.min":
              "[slug].(dashboard)._common.settings.SettingsForm.slugRequired",
            "string.max":
              "[slug].(dashboard)._common.settings.SettingsForm.slugTooLong",
            "string.pattern.base":
              "[slug].(dashboard)._common.settings.SettingsForm.slugPatternInvalid",
            "any.invalid":
              "[slug].(dashboard)._common.settings.SettingsForm.slugReserved",
          } as Record<string, ParseKeys>),
        title: Joi.string()
          .min(1)
          .max(CONTEST_TITLE_MAX_LENGTH)
          .required()
          .messages({
            "any.required":
              "[slug].(dashboard)._common.settings.SettingsForm.titleRequired",
            "string.empty":
              "[slug].(dashboard)._common.settings.SettingsForm.titleRequired",
            "string.min":
              "[slug].(dashboard)._common.settings.SettingsForm.titleRequired",
            "string.max":
              "[slug].(dashboard)._common.settings.SettingsForm.titleTooLong",
          } as Record<string, ParseKeys>),
        languages: Joi.object()
          .pattern(Joi.string(), Joi.boolean())
          .custom(
            (value: { [key in SubmissionLanguage]: boolean }, helpers) => {
              const hasSelectedLanguage = Object.values(value).some(
                (selected) => selected === true,
              );
              if (!hasSelectedLanguage) {
                return helpers.error("languages.required");
              }
              return value;
            },
          )
          .required()
          .messages({
            "any.required":
              "[slug].(dashboard)._common.settings.SettingsForm.languagesRequired",
            "languages.required":
              "[slug].(dashboard)._common.settings.SettingsForm.languagesRequired",
          } as Record<string, ParseKeys>),
        startAt: Joi.string()
          .pattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
          .custom((value: string, helpers) => {
            try {
              // Skip future validation if contest is not in NOT_STARTED status
              if (contestStatus !== ContestStatus.NOT_STARTED) {
                return value;
              }

              const startDate = new Date(value);
              const currentTime = ServerClock.date();
              if (startDate <= currentTime) {
                return helpers.error("datetime-local.future");
              }
            } catch {
              return helpers.error("datetime-local.invalid");
            }

            return value;
          })
          .required()
          .messages({
            "any.required":
              "[slug].(dashboard)._common.settings.SettingsForm.startAtRequired",
            "string.pattern.base":
              "[slug].(dashboard)._common.settings.SettingsForm.startAtInvalid",
            "datetime-local.invalid":
              "[slug].(dashboard)._common.settings.SettingsForm.startAtInvalid",
            "datetime-local.future":
              "[slug].(dashboard)._common.settings.SettingsForm.startAtFuture",
          } as Record<string, ParseKeys>),
        endAt: Joi.string()
          .pattern(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
          .custom((value: string, helpers) => {
            try {
              const endDate = new Date(value);
              const startValue = helpers.state.ancestors[0].startAt as string;

              if (startValue) {
                const startDate = new Date(startValue);
                if (endDate <= startDate) {
                  return helpers.error("datetime-local.after-start");
                }
              }

              return value;
            } catch {
              return helpers.error("datetime-local.invalid");
            }
          })
          .required()
          .messages({
            "any.required":
              "[slug].(dashboard)._common.settings.SettingsForm.endAtRequired",
            "string.pattern.base":
              "[slug].(dashboard)._common.settings.SettingsForm.endAtInvalid",
            "datetime-local.invalid":
              "[slug].(dashboard)._common.settings.SettingsForm.endAtInvalid",
            "datetime-local.after-start":
              "[slug].(dashboard)._common.settings.SettingsForm.endAtAfterStart",
          } as Record<string, ParseKeys>),
        autoFreezeAt: Joi.string()
          .allow("")
          .custom((value: string, helpers) => {
            try {
              if (value === "") {
                return value;
              }

              const pattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
              if (!pattern.test(value)) {
                return helpers.error("datetime-local.invalid");
              }

              const autoFreezeDate = new Date(value);
              const startValue = helpers.state.ancestors[0].startAt as string;
              const endValue = helpers.state.ancestors[0].endAt as string;
              const now = ServerClock.date();

              if (startValue) {
                const startDate = new Date(startValue);
                if (autoFreezeDate <= startDate) {
                  return helpers.error(
                    "datetime-local.auto-freeze-after-start",
                  );
                }
              }

              if (endValue) {
                const endDate = new Date(endValue);
                if (autoFreezeDate >= endDate) {
                  return helpers.error("datetime-local.auto-freeze-before-end");
                }
              }

              if (autoFreezeDate <= now) {
                return helpers.error("datetime-local.future");
              }

              return value;
            } catch {
              return helpers.error("datetime-local.invalid");
            }
          })
          .optional()
          .messages({
            "string.pattern.base":
              "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtInvalid",
            "datetime-local.invalid":
              "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtInvalid",
            "datetime-local.auto-freeze-after-start":
              "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtBeforeStart",
            "datetime-local.auto-freeze-before-end":
              "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtAfterEnd",
            "datetime-local.future":
              "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtFuture",
          } as Record<string, ParseKeys>),
        frozenAt: Joi.optional(),
        unfrozenAt: Joi.optional(),
        ipCIDRs: Joi.string()
          .allow("")
          .custom((value: string, helpers) => {
            const cidrs = ArrayUtil.fromString(value);
            // IPv4 or IPv6 blocks, like core accepts
            for (const cidr of cidrs) {
              if (Joi.string().ip({ cidr: "required" }).validate(cidr).error) {
                return helpers.error("ipCIDRs.invalid");
              }
            }
            return value;
          })
          .messages({
            "ipCIDRs.invalid":
              "[slug].(dashboard)._common.settings.SettingsForm.ipCIDRsInvalid",
          } as Record<string, ParseKeys>),
        settings: Joi.object({
          autoJudgeMode: Joi.string()
            .valid(...Object.values(AutoJudgeMode))
            .required(),
          isClarificationEnabled: Joi.boolean().required(),
          isPrintRequestEnabled: Joi.boolean().required(),
          isBalloonEnabled: Joi.boolean().required(),
          isSpectatorEnabled: Joi.boolean().required(),
        }).required(),
      }).required(),
      problems: Joi.array()
        .items(
          Joi.object({
            _id: Joi.string(),
            color: Joi.string()
              .pattern(/^#[A-Fa-f0-9]{6}$/)
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemColorRequired",
                "string.empty":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemColorRequired",
                "string.pattern.base":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemColorInvalid",
              } as Record<string, ParseKeys>),
            title: Joi.string()
              .min(1)
              .max(PROBLEM_TITLE_MAX_LENGTH)
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTitleRequired",
                "string.empty":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTitleRequired",
                "string.min":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTitleRequired",
                "string.max":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTitleTooLong",
              } as Record<string, ParseKeys>),
            newDescription: Joi.when("_id", {
              is: Joi.exist(),
              then: Joi.optional(),
              otherwise: Joi.custom((value: File[], helpers) => {
                if (value.length === 0) {
                  return helpers.error("file.required");
                }
                if (value[0].size > ATTACHMENT_MAX_SIZE_BYTES) {
                  return helpers.error("file.too-large");
                }
                if (value[0].type !== "application/pdf") {
                  return helpers.error("file.invalid-type");
                }
                return value;
              }).required(),
            }).messages({
              "any.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionRequired",
              "file.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionRequired",
              "file.too-large":
                "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionTooLarge",
              "file.invalid-type":
                "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionPDF",
            } as Record<string, ParseKeys>),
            timeLimitMs: Joi.number()
              .positive()
              .max(PROBLEM_TIME_LIMIT_MAX_MS)
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTimeLimitRequired",
                "number.positive":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTimeLimitPositive",
                "number.max":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemTimeLimitMax",
              } as Record<string, ParseKeys>),
            memoryLimitMb: Joi.number()
              .positive()
              .max(PROBLEM_MEMORY_LIMIT_MAX_MB)
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemMemoryLimitRequired",
                "number.positive":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemMemoryLimitPositive",
                "number.max":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemMemoryLimitMax",
              } as Record<string, ParseKeys>),
            checkerType: Joi.string()
              .valid(...Object.values(ProblemCheckerType))
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerTypeRequired",
                "any.only":
                  "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerTypeRequired",
              } as Record<string, ParseKeys>),
            floatTolerance: Joi.when("checkerType", {
              is: ProblemCheckerType.FLOAT,
              then: Joi.number()
                .positive()
                .max(PROBLEM_FLOAT_TOLERANCE_MAX)
                .required(),
              otherwise: Joi.any(),
            }).messages({
              "any.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRequired",
              "number.base":
                "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRequired",
              "number.positive":
                "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRange",
              "number.max":
                "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRange",
            } as Record<string, ParseKeys>),
            checkerLanguage: Joi.when("checkerType", {
              is: ProblemCheckerType.CUSTOM,
              then: Joi.string()
                .valid(...Object.values(SubmissionLanguage))
                .required(),
              otherwise: Joi.any(),
            }).messages({
              "any.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerLanguageRequired",
              "any.only":
                "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerLanguageRequired",
              "string.empty":
                "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerLanguageRequired",
            } as Record<string, ParseKeys>),
            newChecker: Joi.when("checkerType", {
              is: ProblemCheckerType.CUSTOM,
              then: Joi.when("checker", {
                is: Joi.object().required(),
                then: Joi.custom(SettingsForm.checkerFileValidator(false)),
                otherwise: Joi.custom(
                  SettingsForm.checkerFileValidator(true),
                ).required(),
              }),
              otherwise: Joi.any(),
            }).messages({
              "any.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerRequired",
              "file.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerRequired",
              "file.too-large":
                "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerTooLarge",
            } as Record<string, ParseKeys>),
            newTestCases: Joi.when("_id", {
              is: Joi.exist(),
              then: Joi.custom(SettingsForm.testCasesFileValidator(false)),
              otherwise: Joi.custom(
                SettingsForm.testCasesFileValidator(true),
              ).required(),
            }).messages({
              "any.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesRequired",
              "file.required":
                "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesRequired",
              "file.too-large":
                "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooLarge",
              "file.invalid-type":
                "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesZip",
            } as Record<string, ParseKeys>),
          }).unknown(),
        )
        .max(CONTEST_PROBLEMS_MAX_COUNT)
        .required()
        .messages({
          "array.max":
            "[slug].(dashboard)._common.settings.SettingsForm.problemsTooMany",
        } as Record<string, ParseKeys>),
      members: Joi.array()
        .items(
          Joi.object({
            _id: Joi.string(),
            type: Joi.string()
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberTypeRequired",
                "string.empty":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberTypeRequired",
              } as Record<string, ParseKeys>),
            name: Joi.string()
              .min(1)
              .max(MEMBER_NAME_MAX_LENGTH)
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberNameRequired",
                "string.empty":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberNameRequired",
                "string.min":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberNameRequired",
                "string.max":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberNameTooLong",
              } as Record<string, ParseKeys>),
            login: Joi.string()
              .min(1)
              .max(MEMBER_LOGIN_MAX_LENGTH)
              .required()
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberLoginRequired",
                "string.empty":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberLoginRequired",
                "string.min":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberLoginRequired",
                "string.max":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberLoginTooLong",
              } as Record<string, ParseKeys>),
            password: Joi.string()
              .min(1)
              .max(MEMBER_PASSWORD_MAX_LENGTH)
              .when("_id", {
                is: Joi.exist(),
                then: Joi.allow("").optional(),
                otherwise: Joi.required(),
              })
              .messages({
                "any.required":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordRequired",
                "string.empty":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordRequired",
                "string.min":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordRequired",
                "string.max":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordTooLong",
              } as Record<string, ParseKeys>),
            ip: Joi.string()
              .allow("")
              // A single IPv4 or IPv6 address, never a block
              .ip({ cidr: "forbidden" })
              .messages({
                "string.ip":
                  "[slug].(dashboard)._common.settings.SettingsForm.memberIpInvalid",
              } as Record<string, ParseKeys>),
          }).unknown(),
        )
        .max(CONTEST_MEMBERS_MAX_COUNT)
        .required()
        .messages({
          "array.max":
            "[slug].(dashboard)._common.settings.SettingsForm.membersTooMany",
        } as Record<string, ParseKeys>),
    }).unknown();

  /**
   * Validates a selected test cases file, which must be a zip of at most
   * 10MB. It is required only for new problems.
   */
  private static testCasesFileValidator(required: boolean) {
    return (value: File[], helpers: Joi.CustomHelpers) => {
      if (value.length === 0) {
        return required ? helpers.error("file.required") : value;
      }
      if (value[0].size > ATTACHMENT_MAX_SIZE_BYTES) {
        return helpers.error("file.too-large");
      }
      if (!value[0].name.toLowerCase().endsWith(".zip")) {
        return helpers.error("file.invalid-type");
      }
      return value;
    };
  }

  /**
   * Validates a selected CUSTOM checker source file, of at most 10MB. It is
   * required only when the problem has no checker yet.
   */
  private static checkerFileValidator(required: boolean) {
    return (value: File[] | undefined, helpers: Joi.CustomHelpers) => {
      if (!value || value.length === 0) {
        return required ? helpers.error("file.required") : value;
      }
      if (value[0].size > ATTACHMENT_MAX_SIZE_BYTES) {
        return helpers.error("file.too-large");
      }
      return value;
    };
  }

  // Results by whether the zip needs .ans files, which depends on the checker
  private static testCasesResults = {
    withAnswers: new WeakMap<File, Promise<TestCasesZipResult>>(),
    inputsOnly: new WeakMap<File, Promise<TestCasesZipResult>>(),
  };

  /**
   * Validates the form with the Joi schema and then checks the content of
   * every selected test cases zip, which needs to read the files and so cannot
   * run in the synchronous schema.
   */
  static resolver(contestStatus: ContestStatus): Resolver<SettingsFormType> {
    const schemaResolver = joiResolver(SettingsForm.schema(contestStatus));

    return async (values, context, options) => {
      const result = await schemaResolver(values, context, options);
      const invalidTestCases = await SettingsForm.findInvalidTestCases(
        values.problems ?? [],
      );
      if (invalidTestCases.length === 0) {
        return result;
      }

      const errors: FieldErrors<SettingsFormType> = { ...result.errors };
      if (errors.problems && !Array.isArray(errors.problems)) {
        return result;
      }
      const problemErrors = [...((errors.problems as unknown[]) ?? [])];
      for (const { index, error, names } of invalidTestCases) {
        const existing = problemErrors[index] as
          { newTestCases?: unknown } | undefined;
        if (existing?.newTestCases) {
          continue;
        }
        problemErrors[index] = {
          ...(existing as object),
          newTestCases: {
            type: `file.${error}`,
            message: SettingsForm.testCasesErrorMessage(error, names),
          },
        };
      }
      errors.problems =
        problemErrors as FieldErrors<SettingsFormType>["problems"];
      return { values: {}, errors };
    };
  }

  private static testCasesErrorMessage(
    error: TestCasesZipError,
    names: string[],
  ): string {
    const id = TEST_CASES_ERROR_MESSAGES[error];
    if (names.length === 0) {
      return id;
    }
    const listed = names.slice(0, TEST_CASES_LISTED_NAMES_MAX).join(", ");
    return FormErrorMessage.encode(id, {
      names:
        names.length > TEST_CASES_LISTED_NAMES_MAX ? `${listed}, …` : listed,
    });
  }

  private static async findInvalidTestCases(
    problems: SettingsFormType["problems"],
  ): Promise<{ index: number; error: TestCasesZipError; names: string[] }[]> {
    const results = await Promise.all(
      problems.map((problem) => {
        const file = SettingsForm.parseFiles(problem.newTestCases);
        if (!file || !file.name.toLowerCase().endsWith(".zip")) {
          return null;
        }
        const requireAnswers =
          problem.checkerType !== ProblemCheckerType.CUSTOM;
        const cache = requireAnswers
          ? SettingsForm.testCasesResults.withAnswers
          : SettingsForm.testCasesResults.inputsOnly;
        if (!cache.has(file)) {
          cache.set(
            file,
            TestCasesZipValidator.validate(
              file,
              PROBLEM_TEST_CASES_MAX_COUNT,
              undefined,
              requireAnswers,
            ),
          );
        }
        return cache.get(file)!;
      }),
    );
    return results.flatMap((result, index) =>
      result && "error" in result
        ? [{ index, error: result.error, names: result.names }]
        : [],
    );
  }

  static parseFiles(files: File[] | undefined) {
    return !!files && files.length > 0 ? files[0] : undefined;
  }

  static fromResponseDTO(
    contest: ContestWithMembersAndProblemsResponseDTO,
  ): SettingsFormType {
    const problems = [...contest.problems]
      .toSorted((a, b) => a.letter.localeCompare(b.letter))
      .map((problem) => ({
        _id: problem.id,
        color: problem.color,
        title: problem.title,
        description: problem.description,
        newDescription: [],
        timeLimitMs: problem.timeLimit.toString(),
        memoryLimitMb: problem.memoryLimit.toString(),
        checkerType: problem.checkerType,
        floatTolerance:
          problem.floatTolerance?.toString() ?? PROBLEM_FLOAT_TOLERANCE_DEFAULT,
        testCases: problem.testCases,
        newTestCases: [],
        checker: problem.checker,
        newChecker: [],
        checkerLanguage: problem.checkerLanguage ?? ("" as const),
      }));

    const members = contest.members.map((member) => ({
      _id: member.id,
      type: member.type,
      name: member.name,
      login: member.login,
      password: undefined,
      ip: member.ip ?? "",
    }));

    const languages = Object.values(SubmissionLanguage).reduce(
      (acc, lang) => {
        acc[lang] = contest.languages.includes(lang);
        return acc;
      },
      {} as Record<SubmissionLanguage, boolean>,
    );

    return {
      contest: {
        slug: contest.slug,
        title: contest.title,
        languages,
        startAt: DateTimeUtil.toDatetimeLocal(contest.startAt),
        endAt: DateTimeUtil.toDatetimeLocal(contest.endAt),
        autoFreezeAt: contest.autoFreezeAt
          ? DateTimeUtil.toDatetimeLocal(contest.autoFreezeAt)
          : "",
        frozenAt: contest.frozenAt,
        ipCIDRs: ArrayUtil.toString(contest.ipCIDRs),
        settings: {
          autoJudgeMode: contest.settings.autoJudgeMode,
          isClarificationEnabled: contest.settings.isClarificationEnabled,
          isPrintRequestEnabled: contest.settings.isPrintRequestEnabled,
          isBalloonEnabled: contest.settings.isBalloonEnabled,
          isSpectatorEnabled: contest.settings.isSpectatorEnabled,
        },
      },
      members,
      problems,
    };
  }

  /**
   * @param form The submitted form.
   * @param version The version of the contest the form was loaded from.
   */
  static toInputDTO(
    form: SettingsFormType,
    version: number,
  ): UpdateContestInputDTO {
    return {
      version,
      slug: form.contest.slug,
      title: form.contest.title,
      languages: Object.keys(form.contest.languages).filter(
        (language) => form.contest.languages[language as SubmissionLanguage],
      ) as SubmissionLanguage[],
      startAt: DateTimeUtil.fromDatetimeLocal(form.contest.startAt),
      endAt: DateTimeUtil.fromDatetimeLocal(form.contest.endAt),
      autoFreezeAt: form.contest.autoFreezeAt
        ? DateTimeUtil.fromDatetimeLocal(form.contest.autoFreezeAt)
        : undefined,
      ipCIDRs: ArrayUtil.fromString(form.contest.ipCIDRs),
      settings: {
        autoJudgeMode: form.contest.settings.autoJudgeMode,
        isClarificationEnabled: form.contest.settings.isClarificationEnabled,
        isPrintRequestEnabled: form.contest.settings.isPrintRequestEnabled,
        isBalloonEnabled: form.contest.settings.isBalloonEnabled,
        isSpectatorEnabled: form.contest.settings.isSpectatorEnabled,
      },
      members: form.members.map((member) => ({
        id: member._id,
        type: member.type,
        name: member.name,
        login: member.login,
        password:
          member.password && member.password.length > 0
            ? member.password
            : undefined,
        ip: member.ip !== "" ? member.ip : undefined,
      })),
      problems: form.problems.map((problem, idx) => ({
        id: problem._id,
        letter: String.fromCharCode(65 + idx),
        color: problem.color,
        title: problem.title,
        description: problem.description,
        newDescription: this.parseFiles(problem.newDescription),
        timeLimitMs: parseInt(problem.timeLimitMs, 10),
        memoryLimitMb: parseInt(problem.memoryLimitMb, 10),
        checkerType: problem.checkerType,
        floatTolerance:
          problem.checkerType === ProblemCheckerType.FLOAT
            ? parseFloat(problem.floatTolerance)
            : null,
        testCases: problem.testCases,
        newTestCases: this.parseFiles(problem.newTestCases),
        ...(problem.checkerType === ProblemCheckerType.CUSTOM
          ? {
              checker: problem.checker ?? null,
              newChecker: this.parseFiles(problem.newChecker),
              checkerLanguage: problem.checkerLanguage as SubmissionLanguage,
            }
          : { checker: null, checkerLanguage: null }),
      })),
    };
  }
}
