import { strToU8, zipSync } from "fflate";
import type { FieldErrors } from "react-hook-form";

import {
  PROBLEM_TEST_CASES_MAX_COUNT,
  SettingsForm,
  SettingsFormType,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { MemberType } from "@/domain/enumerate/MemberType";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { MockDate } from "@/test/mock/MockDate";
import {
  MockAttachmentResponseDTO,
  MockContestWithMembersAndProblemsDTO,
} from "@/test/mock/response/MockDTOs";
import { ArrayUtil } from "@/util/ArrayUtil";
import { DateTimeUtil } from "@/util/DateTimeUtil";
import { TestCasesZipValidator } from "@/util/TestCasesZipValidator";

describe("SettingsForm", () => {
  const validData: SettingsFormType = {
    contest: {
      slug: "test-slug",
      title: "Test Contest",
      languages: {
        [SubmissionLanguage.C_17]: true,
        [SubmissionLanguage.CPP_17]: true,
        [SubmissionLanguage.KOTLIN_2]: true,
        [SubmissionLanguage.PYTHON_312]: true,
        [SubmissionLanguage.JAVA_21]: true,
        [SubmissionLanguage.NODE_22]: true,
      },
      startAt: MockDate.now().future(1).toDateTime(),
      endAt: MockDate.now().future(2).toDateTime(),
      autoFreezeAt: MockDate.now().future(1.5).toDateTime(),
      ipCIDRs: "0.0.0.0/0",
      settings: {
        autoJudgeMode: AutoJudgeMode.ENABLED,
        isClarificationEnabled: true,
        isPrintRequestEnabled: true,
        isBalloonEnabled: true,
        isSpectatorEnabled: true,
      },
    },
    problems: [
      {
        color: "#000000",
        title: "Test Problem",
        newDescription: [
          new File([], "description.pdf", { type: "application/pdf" }),
        ],
        timeLimitMs: "1000",
        memoryLimitMb: "256",
        checkerType: ProblemCheckerType.TOKENS,
        floatTolerance: "0.000001",
        newTestCases: [new File([], "test.zip", { type: "application/zip" })],
        checkerLanguage: "",
      },
    ],
    members: [
      {
        type: MemberType.CONTESTANT,
        name: "Ada Lovelace",
        login: "ada",
        password: "password",
        ip: "0.0.0.0",
      },
    ],
  };

  describe("schema", () => {
    const validate = (
      data: unknown,
      status: ContestStatus = ContestStatus.NOT_STARTED,
    ) => SettingsForm.schema(status).validate(data).error?.message;

    it("should validate the schema with valid data", () => {
      expect(validate(validData)).toBeUndefined();
    });

    it("validates slug", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, slug: undefined },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.slugRequired");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, slug: "" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.slugRequired");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, slug: "a".repeat(31) },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.slugTooLong");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, slug: "invalid slug" },
        }),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.slugPatternInvalid",
      );
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, slug: "Error" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.slugReserved");
    });

    it("validates title", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, title: undefined },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.titleRequired");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, title: "" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.titleRequired");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, title: "a".repeat(201) },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.titleTooLong");
    });

    it("validates languages", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, languages: undefined },
        }),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.languagesRequired",
      );
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            languages: {
              [SubmissionLanguage.C_17]: false,
              [SubmissionLanguage.CPP_17]: false,
              [SubmissionLanguage.KOTLIN_2]: false,
              [SubmissionLanguage.PYTHON_312]: false,
              [SubmissionLanguage.JAVA_21]: false,
              [SubmissionLanguage.NODE_22]: false,
            },
          },
        }),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.languagesRequired",
      );
    });

    it("validates startAt", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, startAt: undefined },
        }),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.startAtRequired",
      );
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, startAt: "invalid-date" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.startAtInvalid");
      expect(
        validate(
          {
            ...validData,
            contest: {
              ...validData.contest,
              startAt: MockDate.now().past(12).toDateTime(),
            },
          },
          ContestStatus.NOT_STARTED,
        ),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.startAtFuture");
      expect(
        validate(
          {
            ...validData,
            contest: {
              ...validData.contest,
              startAt: MockDate.now().past(1).toDateTime(),
            },
          },
          ContestStatus.IN_PROGRESS,
        ),
      ).toBeUndefined();
    });

    it("validates endAt", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, endAt: undefined },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.endAtRequired");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, endAt: "invalid-date" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.endAtInvalid");
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            startAt: MockDate.now().future(13).toDateTime(),
            endAt: MockDate.now().future(12).toDateTime(),
          },
        }),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.endAtAfterStart",
      );
    });

    it("validates autoFreezeAt", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, autoFreezeAt: "" },
        }),
      ).toBeUndefined();
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, autoFreezeAt: undefined },
        }),
      ).toBeUndefined();
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, autoFreezeAt: "invalid-date" },
        }),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtInvalid",
      );
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            startAt: MockDate.now().future(12).toDateTime(),
            endAt: MockDate.now().future(13).toDateTime(),
            autoFreezeAt: MockDate.now().future(11).toDateTime(),
          },
        }),
      ).toContain(
        "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtBeforeStart",
      );
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            startAt: MockDate.now().future(12).toDateTime(),
            endAt: MockDate.now().future(13).toDateTime(),
            autoFreezeAt: MockDate.now().future(14).toDateTime(),
          },
        }),
      ).toContain(
        "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtAfterEnd",
      );
      expect(
        validate(
          {
            ...validData,
            contest: {
              ...validData.contest,
              startAt: MockDate.now().past(12).toDateTime(),
              endAt: MockDate.now().future(12).toDateTime(),
              autoFreezeAt: MockDate.now().past(11).toDateTime(),
            },
          },
          ContestStatus.IN_PROGRESS,
        ),
      ).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.autoFreezeAtFuture",
      );
    });

    it("validates ipCIDRs", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, ipCIDRs: "" },
        }),
      ).toBeUndefined();
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            ipCIDRs: "192.168.0.0/24, 10.0.0.0/8",
          },
        }),
      ).toBeUndefined();
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, ipCIDRs: "999.999.999.999/24" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.ipCIDRsInvalid");
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, ipCIDRs: "192.168.1.1" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.ipCIDRsInvalid");
      // Core accepts IPv6 blocks too, for clients that reach it over IPv6
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            ipCIDRs: "192.168.0.0/24, 2001:db8::/32",
          },
        }),
      ).toBeUndefined();
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, ipCIDRs: "2001:db8::/129" },
        }),
      ).toBe("[slug].(dashboard)._common.settings.SettingsForm.ipCIDRsInvalid");
    });

    it("validates contest settings", () => {
      expect(
        validate({
          ...validData,
          contest: { ...validData.contest, settings: undefined },
        }),
      ).toBeDefined();
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            settings: {
              ...validData.contest.settings,
              autoJudgeMode: undefined,
            },
          },
        }),
      ).toBeDefined();
      expect(
        validate({
          ...validData,
          contest: {
            ...validData.contest,
            settings: {
              ...validData.contest.settings,
              autoJudgeMode: "INVALID" as AutoJudgeMode,
            },
          },
        }),
      ).toBeDefined();
    });

    describe("problems validation", () => {
      const baseProblem = validData.problems[0];

      it("validates problems count", () => {
        expect(
          validate({
            ...validData,
            problems: Array.from({ length: 20 }, () => baseProblem),
          }),
        ).toBeUndefined();
        expect(
          validate({
            ...validData,
            problems: Array.from({ length: 21 }, () => baseProblem),
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemsTooMany",
        );
      });

      it("validates color", () => {
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, color: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemColorRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, color: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemColorRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, color: "not-a-hex" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemColorInvalid",
        );
      });

      it("validates title", () => {
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, title: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTitleRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, title: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTitleRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, title: "a".repeat(201) }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTitleTooLong",
        );
      });

      it("validates newDescription", () => {
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newDescription: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newDescription: [] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionRequired",
        );

        const largePdf = new File(
          [new Uint8Array(10 * 1024 * 1024 + 1)],
          "large.pdf",
          { type: "application/pdf" },
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newDescription: [largePdf] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionTooLarge",
        );

        const wrongTypeFile = new File([], "description.txt", {
          type: "text/plain",
        });
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newDescription: [wrongTypeFile] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemDescriptionPDF",
        );

        // Optional when _id exists
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, _id: "prob-1", newDescription: [] }],
          }),
        ).toBeUndefined();
      });

      it("validates timeLimitMs and memoryLimitMb", () => {
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, timeLimitMs: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTimeLimitRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, timeLimitMs: "0" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTimeLimitPositive",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, timeLimitMs: "10001" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTimeLimitMax",
        );

        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, memoryLimitMb: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemMemoryLimitRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, memoryLimitMb: "-10" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemMemoryLimitPositive",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, memoryLimitMb: "1025" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemMemoryLimitMax",
        );
      });

      it("validates the custom checker", () => {
        const custom = {
          ...baseProblem,
          checkerType: ProblemCheckerType.CUSTOM,
          checkerLanguage: SubmissionLanguage.JAVA_21,
          newChecker: [new File(["x"], "Checker.java")],
        };
        expect(validate({ ...validData, problems: [custom] })).toBeUndefined();
        expect(
          validate({
            ...validData,
            problems: [{ ...custom, checkerLanguage: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerLanguageRequired",
        );
        expect(
          validate({ ...validData, problems: [{ ...custom, newChecker: [] }] }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...custom, newChecker: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...custom,
                newChecker: [],
                checker: MockAttachmentResponseDTO(),
              },
            ],
          }),
        ).toBeUndefined();
        const large = new File(["x"], "Checker.java");
        Object.defineProperty(large, "size", { value: 10 * 1024 * 1024 + 1 });
        expect(
          validate({
            ...validData,
            problems: [{ ...custom, newChecker: [large] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerTooLarge",
        );
      });

      it("validates checkerType and floatTolerance", () => {
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, checkerType: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerTypeRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, checkerType: "TESTLIB" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemCheckerTypeRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, floatTolerance: "" }],
          }),
        ).toBeUndefined();
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...baseProblem,
                checkerType: ProblemCheckerType.FLOAT,
                floatTolerance: "",
              },
            ],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...baseProblem,
                checkerType: ProblemCheckerType.FLOAT,
                floatTolerance: undefined,
              },
            ],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...baseProblem,
                checkerType: ProblemCheckerType.FLOAT,
                floatTolerance: "0",
              },
            ],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRange",
        );
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...baseProblem,
                checkerType: ProblemCheckerType.FLOAT,
                floatTolerance: "1.5",
              },
            ],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemFloatToleranceRange",
        );
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...baseProblem,
                checkerType: ProblemCheckerType.FLOAT,
                floatTolerance: "1e-6",
              },
            ],
          }),
        ).toBeUndefined();
      });

      it("validates newTestCases", () => {
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newTestCases: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesRequired",
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newTestCases: [] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesRequired",
        );

        const largeZip = new File(
          [new Uint8Array(10 * 1024 * 1024 + 1)],
          "large.zip",
          { type: "application/zip" },
        );
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newTestCases: [largeZip] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooLarge",
        );

        const wrongTypeFile = new File([], "test.csv", {
          type: "text/csv",
        });
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, newTestCases: [wrongTypeFile] }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesZip",
        );

        // The type is checked by extension, whatever the browser reports
        expect(
          validate({
            ...validData,
            problems: [
              {
                ...baseProblem,
                newTestCases: [
                  new File([], "CASES.ZIP", {
                    type: "application/x-zip-compressed",
                  }),
                ],
              },
            ],
          }),
        ).toBeUndefined();

        // Optional when _id exists
        expect(
          validate({
            ...validData,
            problems: [{ ...baseProblem, _id: "prob-1", newTestCases: [] }],
          }),
        ).toBeUndefined();
        expect(
          validate({
            ...validData,
            problems: [
              { ...baseProblem, _id: "prob-1", newTestCases: undefined },
            ],
          }),
        ).toBeUndefined();

        // A replacement file of an existing problem is still checked
        expect(
          validate({
            ...validData,
            problems: [
              { ...baseProblem, _id: "prob-1", newTestCases: [wrongTypeFile] },
            ],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesZip",
        );
        expect(
          validate({
            ...validData,
            problems: [
              { ...baseProblem, _id: "prob-1", newTestCases: [largeZip] },
            ],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooLarge",
        );
      });
    });

    describe("members validation", () => {
      const baseMember = validData.members[0];

      it("validates members count", () => {
        const members = (length: number) =>
          Array.from({ length }, (_, i) => ({
            ...baseMember,
            login: `member${i}`,
          }));
        expect(
          validate({ ...validData, members: members(500) }),
        ).toBeUndefined();
        expect(validate({ ...validData, members: members(501) })).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.membersTooMany",
        );
      });

      it("validates type", () => {
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, type: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberTypeRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, type: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberTypeRequired",
        );
      });

      it("validates name", () => {
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, name: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberNameRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, name: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberNameRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, name: "a".repeat(51) }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberNameTooLong",
        );
      });

      it("validates login", () => {
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, login: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberLoginRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, login: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberLoginRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, login: "a".repeat(31) }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberLoginTooLong",
        );
      });

      it("validates password", () => {
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, password: undefined }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, password: "" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordRequired",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, password: "a".repeat(31) }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberPasswordTooLong",
        );

        // Optional / allowed empty when _id exists
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, _id: "member-1", password: "" }],
          }),
        ).toBeUndefined();
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, _id: "member-1", password: undefined }],
          }),
        ).toBeUndefined();
      });

      it("validates ip", () => {
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, ip: "" }],
          }),
        ).toBeUndefined();
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, ip: "invalid-ip" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberIpInvalid",
        );
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, ip: "2001:db8::7" }],
          }),
        ).toBeUndefined();
        // Core accepts only a single address, not a block
        expect(
          validate({
            ...validData,
            members: [{ ...baseMember, ip: "192.168.0.0/24" }],
          }),
        ).toBe(
          "[slug].(dashboard)._common.settings.SettingsForm.memberIpInvalid",
        );
      });
    });
  });

  describe("resolver", () => {
    const zip = (entries: Record<string, string>, name = "cases.zip") =>
      new File(
        [
          zipSync(
            Object.fromEntries(
              Object.entries(entries).map(([key, value]) => [
                key,
                strToU8(value),
              ]),
            ),
          ) as BlobPart,
        ],
        name,
        { type: "application/zip" },
      );
    const cases = (count: number) =>
      zip(
        Object.fromEntries(
          Array.from({ length: count }, (_, i) => [
            [`${i}.in`, `in${i}`],
            [`${i}.ans`, `out${i}`],
          ]).flat(),
        ),
      );

    const resolve = (data: SettingsFormType) =>
      SettingsForm.resolver(ContestStatus.NOT_STARTED)(data, undefined, {
        fields: {},
        shouldUseNativeValidation: false,
      });

    const withTestCases = (...files: File[]): SettingsFormType => ({
      ...validData,
      problems: files.map((file) => ({
        ...validData.problems[0],
        newTestCases: [file],
      })),
    });

    afterEach(() => jest.restoreAllMocks());

    it("accepts test cases files up to the maximum count", async () => {
      const result = await resolve(
        withTestCases(cases(PROBLEM_TEST_CASES_MAX_COUNT)),
      );

      expect(result.errors).toEqual({});
    });

    it("rejects test cases files above the maximum count", async () => {
      const result = await resolve(
        withTestCases(cases(1), cases(PROBLEM_TEST_CASES_MAX_COUNT + 1)),
      );

      const problems = result.errors.problems as FieldErrors[];
      expect(result.values).toEqual({});
      expect(problems[0]).toBeUndefined();
      expect(problems[1].newTestCases).toEqual({
        type: "file.too-many",
        message:
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooMany",
      });
    });

    it("lists the offending names in the message", async () => {
      const result = await resolve(
        withTestCases(zip({ "1.in": "1", "1.ans": "1", "notes.txt": "x" })),
      );

      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0].newTestCases).toEqual({
        type: "file.invalid-entries",
        message:
          "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesInvalidEntries?names=notes.txt",
      });
    });

    it("lists at most five names", async () => {
      const extra = Object.fromEntries(
        Array.from({ length: 6 }, (_, i) => [`${i}.txt`, "x"]),
      );

      const result = await resolve(withTestCases(zip(extra)));

      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0].newTestCases?.message).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesInvalidEntries?names=" +
          encodeURIComponent("0.txt, 1.txt, 2.txt, 3.txt, 4.txt, …").replace(
            /%20/g,
            "+",
          ),
      );
    });

    it.each([
      ["invalid-zip", "problemTestCasesInvalidZip"],
      ["empty", "problemTestCasesEmpty"],
      ["too-large", "problemTestCasesTooLargeUncompressed"],
      ["duplicate-entries", "problemTestCasesDuplicateEntries"],
      ["incomplete-pairs", "problemTestCasesIncompletePairs"],
      ["empty-files", "problemTestCasesEmptyFiles"],
      ["not-text", "problemTestCasesNotText"],
    ] as const)("maps the %s error to its message", async (error, key) => {
      jest
        .spyOn(TestCasesZipValidator, "validate")
        .mockResolvedValue({ error, names: [] });

      const result = await resolve(withTestCases(cases(1)));

      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0].newTestCases).toEqual({
        type: `file.${error}`,
        message: `[slug].(dashboard)._common.settings.SettingsForm.${key}`,
      });
    });

    it("keeps schema errors of the same problem", async () => {
      const data = withTestCases(cases(PROBLEM_TEST_CASES_MAX_COUNT + 1));
      data.problems[0].title = "";

      const result = await resolve(data);

      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0].title).toBeDefined();
      expect(problems[0].newTestCases?.type).toBe("file.too-many");
    });

    it("keeps the schema error of the test cases field", async () => {
      jest
        .spyOn(TestCasesZipValidator, "validate")
        .mockResolvedValue({ error: "empty", names: [] });
      const data = withTestCases(cases(1));
      data.problems.push({ ...data.problems[0] });
      data.problems[0].timeLimitMs = "";
      data.problems[1].newTestCases = [
        new File([new Uint8Array(10 * 1024 * 1024 + 1)], "large.zip"),
      ];

      const result = await resolve(data);

      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0].timeLimitMs).toBeDefined();
      expect(problems[0].newTestCases?.type).toBe("file.empty");
      expect(problems[1].newTestCases?.message).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesTooLarge",
      );
    });

    it("keeps array-level problem errors", async () => {
      const data = withTestCases(
        ...Array.from({ length: 21 }, () =>
          cases(PROBLEM_TEST_CASES_MAX_COUNT + 1),
        ),
      );

      const result = await resolve(data);

      expect((result.errors.problems as { type: string }).type).toBe(
        "array.max",
      );
    });

    it("ignores problems without new test cases and non-zip files", async () => {
      const validate = jest.spyOn(TestCasesZipValidator, "validate");
      const data = withTestCases(cases(1));
      data.problems.push({
        ...validData.problems[0],
        _id: "problem-2",
        newTestCases: [],
      });
      data.problems.push({
        ...validData.problems[0],
        newTestCases: [new File(["1,2"], "cases.csv")],
      });

      const result = await resolve(data);

      expect(validate).toHaveBeenCalledTimes(1);
      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0]).toBeUndefined();
      expect(problems[1]).toBeUndefined();
      expect(problems[2].newTestCases?.type).toBe("file.invalid-type");
    });

    it("validates each test cases file once", async () => {
      const validate = jest.spyOn(TestCasesZipValidator, "validate");
      const data = withTestCases(cases(2));

      await resolve(data);
      await resolve(data);

      expect(validate).toHaveBeenCalledTimes(1);
      expect(validate).toHaveBeenCalledWith(
        data.problems[0].newTestCases![0],
        PROBLEM_TEST_CASES_MAX_COUNT,
        undefined,
        true,
      );
    });

    it("accepts only .in files for the custom checker", async () => {
      const inputsOnly = zip({ "1.in": "1", "2.in": "2" });
      const data = withTestCases(inputsOnly, cases(1));
      data.problems = data.problems.map((problem) => ({
        ...problem,
        checkerType: ProblemCheckerType.CUSTOM,
        checkerLanguage: SubmissionLanguage.PYTHON_312,
        newChecker: [new File(["exit(42)"], "checker.py")],
      }));

      const result = await resolve(data);

      const problems = result.errors.problems as FieldErrors[];
      expect(problems[0]).toBeUndefined();
      expect(problems[1].newTestCases?.message).toBe(
        "[slug].(dashboard)._common.settings.SettingsForm.problemTestCasesInvalidEntries?names=0.ans",
      );
    });

    it("validates a file again when the checker changes", async () => {
      const validate = jest.spyOn(TestCasesZipValidator, "validate");
      const data = withTestCases(cases(1));

      await resolve(data);
      data.problems[0] = {
        ...data.problems[0],
        checkerType: ProblemCheckerType.CUSTOM,
      };
      await resolve(data);

      expect(validate).toHaveBeenCalledTimes(2);
      expect(validate.mock.calls[1][3]).toBe(false);
    });
  });

  describe("fromResponseDTO", () => {
    it("should correctly transform a response DTO to a form", () => {
      const responseDTO = MockContestWithMembersAndProblemsDTO();

      const formDTO = SettingsForm.fromResponseDTO(responseDTO);

      expect(formDTO).toEqual({
        contest: {
          slug: responseDTO.slug,
          title: responseDTO.title,
          languages: Object.fromEntries(
            Object.values(SubmissionLanguage).map((lang) => [
              lang,
              responseDTO.languages.includes(lang),
            ]),
          ),
          startAt: DateTimeUtil.toDatetimeLocal(responseDTO.startAt),
          endAt: DateTimeUtil.toDatetimeLocal(responseDTO.endAt),
          autoFreezeAt: responseDTO.autoFreezeAt
            ? DateTimeUtil.toDatetimeLocal(responseDTO.autoFreezeAt)
            : "",
          frozenAt: responseDTO.frozenAt,
          ipCIDRs: ArrayUtil.toString(responseDTO.ipCIDRs),
          settings: responseDTO.settings,
        },
        members: responseDTO.members.map((member) => ({
          _id: member.id,
          type: member.type,
          name: member.name,
          login: member.login,
          password: undefined,
          ip: member.ip ?? "",
        })),
        problems: responseDTO.problems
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
            floatTolerance: "0.000001",
            testCases: problem.testCases,
            newTestCases: [],
            checker: null,
            newChecker: [],
            checkerLanguage: "",
          })),
      });
    });
  });

  describe("checker conversion", () => {
    it("keeps the tolerance of float problems", () => {
      const responseDTO = MockContestWithMembersAndProblemsDTO();
      responseDTO.problems = responseDTO.problems.map((problem) => ({
        ...problem,
        checkerType: ProblemCheckerType.FLOAT,
        floatTolerance: 0.0001,
      }));

      const form = SettingsForm.fromResponseDTO(responseDTO);
      expect(form.problems[0].checkerType).toBe(ProblemCheckerType.FLOAT);
      expect(form.problems[0].floatTolerance).toBe("0.0001");

      const inputDTO = SettingsForm.toInputDTO(form, 1);
      expect(inputDTO.problems[0].checkerType).toBe(ProblemCheckerType.FLOAT);
      expect(inputDTO.problems[0].floatTolerance).toBe(0.0001);
    });

    it("keeps the checker of custom problems", () => {
      const checker = MockAttachmentResponseDTO({
        context: AttachmentContext.PROBLEM_CHECKER,
      });
      const responseDTO = MockContestWithMembersAndProblemsDTO();
      responseDTO.problems = responseDTO.problems.map((problem) => ({
        ...problem,
        checkerType: ProblemCheckerType.CUSTOM,
        checker,
        checkerLanguage: SubmissionLanguage.CPP_17,
      }));

      const form = SettingsForm.fromResponseDTO(responseDTO);
      expect(form.problems[0].checker).toEqual(checker);
      expect(form.problems[0].checkerLanguage).toBe(SubmissionLanguage.CPP_17);

      const newChecker = new File(["int main() {}"], "checker.cpp");
      form.problems[0].newChecker = [newChecker];
      const inputDTO = SettingsForm.toInputDTO(form, 1);
      expect(inputDTO.problems[0]).toMatchObject({
        checkerType: ProblemCheckerType.CUSTOM,
        floatTolerance: null,
        checker,
        newChecker,
        checkerLanguage: SubmissionLanguage.CPP_17,
      });
    });

    it("drops the checker of problems that leave the custom checker", () => {
      const responseDTO = MockContestWithMembersAndProblemsDTO();
      responseDTO.problems = responseDTO.problems.map((problem) => ({
        ...problem,
        checkerType: ProblemCheckerType.CUSTOM,
        checker: MockAttachmentResponseDTO(),
        checkerLanguage: SubmissionLanguage.CPP_17,
      }));
      const form = SettingsForm.fromResponseDTO(responseDTO);
      form.problems[0].checkerType = ProblemCheckerType.TOKENS;

      const inputDTO = SettingsForm.toInputDTO(form, 1);

      expect(inputDTO.problems[0].checker).toBeNull();
      expect(inputDTO.problems[0].checkerLanguage).toBeNull();
      expect(inputDTO.problems[0].newChecker).toBeUndefined();
    });
  });

  describe("toInputDTO", () => {
    it("should convert the response DTO to the input DTO", () => {
      const responseDTO = SettingsForm.toInputDTO(validData, 1);

      expect(responseDTO).toEqual({
        version: 1,
        slug: validData.contest.slug,
        title: validData.contest.title,
        languages: [
          SubmissionLanguage.C_17,
          SubmissionLanguage.CPP_17,
          SubmissionLanguage.KOTLIN_2,
          SubmissionLanguage.PYTHON_312,
          SubmissionLanguage.JAVA_21,
          SubmissionLanguage.NODE_22,
        ],
        startAt: DateTimeUtil.fromDatetimeLocal(validData.contest.startAt),
        endAt: DateTimeUtil.fromDatetimeLocal(validData.contest.endAt),
        autoFreezeAt: DateTimeUtil.fromDatetimeLocal(
          validData.contest.autoFreezeAt!!,
        ),
        frozenAt: validData.contest.frozenAt,
        ipCIDRs: [validData.contest.ipCIDRs],
        settings: validData.contest.settings,
        members: validData.members.map((member) => ({
          id: member._id,
          type: member.type,
          name: member.name,
          login: member.login,
          password: member.password,
          ip: member.ip,
        })),
        problems: validData.problems.map((problem) => ({
          id: problem._id,
          letter: "A",
          color: problem.color,
          title: problem.title,
          description: problem.description,
          newDescription: problem.newDescription!![0],
          timeLimitMs: parseInt(problem.timeLimitMs),
          memoryLimitMb: parseInt(problem.memoryLimitMb),
          checkerType: ProblemCheckerType.TOKENS,
          floatTolerance: null,
          testCases: problem.testCases,
          newTestCases: problem.newTestCases!![0],
          checker: null,
          checkerLanguage: null,
        })),
      });
    });
  });
});
