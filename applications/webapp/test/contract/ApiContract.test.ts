import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";

import { ClarificationAnswerForm } from "@/app/[slug]/(dashboard)/_common/clarifications/ClarificationAnswerForm";
import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { MemberType } from "@/domain/enumerate/MemberType";
import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import {
  MockAdminDashboardResponseDTO,
  MockAnnouncementResponseDTO,
  MockAttachmentResponseDTO,
  MockAuditorDashboardResponseDTO,
  MockAuthenticateRequestDTO,
  MockBalloonResponseDTO,
  MockClarificationResponseDTO,
  MockContestantDashboardResponseDTO,
  MockContestResponseDTO,
  MockContestUpdatedPayloadDTO,
  MockContestWithMembersAndProblemsDTO,
  MockCreateAnnouncementRequestDTO,
  MockCreatePrintRequestRequestDTO,
  MockCreateSubmissionRequestDTO,
  MockExecutionResponseDTO,
  MockGetUploadSignedUrlRequest,
  MockJudgeDashboardResponseDTO,
  MockLeaderboardCellResponseDTO,
  MockLeaderboardResponseDTO,
  MockMemberResponseDTO,
  MockMemberWithLoginResponseDTO,
  MockPrintRequestResponseDTO,
  MockProblemResponseDTO,
  MockProblemWithTestCasesResponseDTO,
  MockResubmitSubmissionsRequestDTO,
  MockSessionResponseDTO,
  MockSignedDownloadAttachmentResponseDTO,
  MockSignedUploadAttachmentResponseDTO,
  MockSpectatorDashboardResponseDTO,
  MockStaffDashboardResponseDTO,
  MockSubmissionResponseDTO,
  MockSubmissionWithCodeAndExecutionsResponseDTO,
  MockSubmissionWithCodeResponseDTO,
  MockUpdateContestRequestDTO,
  MockUpdateStatusPrintRequestRequestDTO,
} from "@/test/mock/response/MockDTOs";

/**
 * Contract tests of the core HTTP and SSE API against the JSON Schemas in contracts/api. The webapp consumes the
 * responses and SSE payloads and produces the requests, so the typed mocks used across the tests must satisfy the
 * schemas: a TS type drifting from the contract makes its mock fail here.
 */
const CONTRACTS_DIR = join(__dirname, "../../../../contracts/api");
const BASE_ID = "https://forsetijudge.com/contracts/api/";

type Schema = Record<string, unknown> & {
  title?: string;
  examples?: unknown[];
};

function listFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? listFiles(path) : [path];
  });
}

const schemas: Record<string, Schema> = Object.fromEntries(
  listFiles(CONTRACTS_DIR)
    .filter((path) => path.endsWith(".schema.json"))
    .map((path) => [
      relative(CONTRACTS_DIR, path),
      JSON.parse(readFileSync(path, "utf-8")),
    ]),
);

function readJson(path: string) {
  return JSON.parse(readFileSync(join(CONTRACTS_DIR, path), "utf-8"));
}

const ajv = new Ajv2020({ allErrors: true, strict: true });
addFormats(ajv);
Object.values(schemas).forEach((schema) => ajv.addSchema(schema));

function expectValid(path: string, value: unknown) {
  const validate = ajv.getSchema(BASE_ID + path);
  if (!validate) throw new Error(`Unknown schema ${path}`);
  // Round trip through JSON as the HTTP client does, dropping undefined fields
  const valid = validate(JSON.parse(JSON.stringify(value)));
  expect({ path, errors: valid ? null : validate.errors }).toEqual({
    path,
    errors: null,
  });
}

describe("API contract", () => {
  it("has schema examples valid against their schemas", () => {
    Object.entries(schemas).forEach(([path, schema]) => {
      (schema.examples ?? []).forEach((example) => expectValid(path, example));
    });
  });

  it("has the enums of the contract", () => {
    const defs = schemas["common.schema.json"].$defs as Record<
      string,
      { enum?: string[] }
    >;
    const cases: [string, object][] = [
      ["memberType", MemberType],
      ["autoJudgeMode", AutoJudgeMode],
      ["submissionLanguage", SubmissionLanguage],
      ["submissionStatus", SubmissionStatus],
      ["submissionAnswer", SubmissionAnswer],
      ["printRequestStatus", PrintRequestStatus],
      ["problemCheckerType", ProblemCheckerType],
      ["attachmentContext", AttachmentContext],
    ];

    cases.forEach(([name, enumeration]) => {
      expect([name, Object.values(enumeration).sort()]).toEqual([
        name,
        [...defs[name].enum!].sort(),
      ]);
    });
  });

  it.each([
    ["response/attachment.schema.json", MockAttachmentResponseDTO()],
    [
      "response/signed-upload-attachment.schema.json",
      MockSignedUploadAttachmentResponseDTO(),
    ],
    [
      "response/signed-download-attachment.schema.json",
      MockSignedDownloadAttachmentResponseDTO(),
    ],
    ["response/contest.schema.json", MockContestResponseDTO()],
    ["sse/contest-updated.schema.json", MockContestUpdatedPayloadDTO()],
    [
      "response/contest-with-members-and-problems.schema.json",
      MockContestWithMembersAndProblemsDTO(),
    ],
    ["response/member.schema.json", MockMemberResponseDTO()],
    [
      "response/member-with-login.schema.json",
      MockMemberWithLoginResponseDTO(),
    ],
    ["response/problem.schema.json", MockProblemResponseDTO()],
    [
      "response/problem-with-test-cases.schema.json",
      MockProblemWithTestCasesResponseDTO(),
    ],
    ["response/execution.schema.json", MockExecutionResponseDTO()],
    ["response/submission.schema.json", MockSubmissionResponseDTO()],
    [
      "response/submission-with-code.schema.json",
      MockSubmissionWithCodeResponseDTO(),
    ],
    [
      "response/submission-with-code-and-executions.schema.json",
      MockSubmissionWithCodeAndExecutionsResponseDTO(),
    ],
    ["response/announcement.schema.json", MockAnnouncementResponseDTO()],
    ["response/clarification.schema.json", MockClarificationResponseDTO()],
    ["response/print-request.schema.json", MockPrintRequestResponseDTO()],
    ["response/balloon.schema.json", MockBalloonResponseDTO()],
    [
      "response/balloon.schema.json",
      MockBalloonResponseDTO({ deliveredAt: "2026-01-01T12:10:00.000Z" }),
    ],
    ["response/leaderboard-cell.schema.json", MockLeaderboardCellResponseDTO()],
    ["response/leaderboard.schema.json", MockLeaderboardResponseDTO()],
    ["response/session.schema.json", MockSessionResponseDTO()],
    ["response/admin-dashboard.schema.json", MockAdminDashboardResponseDTO()],
    ["response/judge-dashboard.schema.json", MockJudgeDashboardResponseDTO()],
    ["response/staff-dashboard.schema.json", MockStaffDashboardResponseDTO()],
    [
      "response/auditor-dashboard.schema.json",
      MockAuditorDashboardResponseDTO(),
    ],
    [
      "response/contestant-dashboard.schema.json",
      MockContestantDashboardResponseDTO(),
    ],
    [
      "response/spectator-dashboard.schema.json",
      MockSpectatorDashboardResponseDTO(),
    ],
    [
      "request/authenticate-to-contest.schema.json",
      MockAuthenticateRequestDTO(),
    ],
    [
      "request/signed-upload-attachment.schema.json",
      MockGetUploadSignedUrlRequest(),
    ],
    [
      "request/create-announcement.schema.json",
      MockCreateAnnouncementRequestDTO(),
    ],
    ["request/update-contest.schema.json", MockUpdateContestRequestDTO()],
    ["request/create-submission.schema.json", MockCreateSubmissionRequestDTO()],
    [
      "request/resubmit-submissions.schema.json",
      MockResubmitSubmissionsRequestDTO(),
    ],
    [
      "request/create-print-request.schema.json",
      MockCreatePrintRequestRequestDTO(),
    ],
    [
      "request/update-status-print-request.schema.json",
      MockUpdateStatusPrintRequestRequestDTO(),
    ],
    [
      "request/answer-clarification.schema.json",
      ClarificationAnswerForm.toInputDTO({ text: "No." }, 1),
    ],
    [
      "request/update-answer-submission.schema.json",
      { answer: SubmissionAnswer.ACCEPTED, version: 1 },
    ],
    ["request/version.schema.json", { version: 1 }],
  ])("has a mock valid against %s", (path, value) => {
    expectValid(path, value);
  });

  it("declares exactly the SSE events the core sends to each room", () => {
    const rooms: Record<string, Record<string, string>> = readJson(
      "sse.json",
    ).rooms;
    const ports: [string, string][] = [
      ["AdminDashboardRoomListener.ts", "admin-dashboard"],
      ["JudgeDashboardRoomListener.ts", "judge-dashboard"],
      ["StaffDashboardRoomListener.ts", "staff-dashboard"],
      ["AuditorDashboardRoomListener.ts", "auditor-dashboard"],
      ["ContestantDashboardRoomListener.ts", "contestant-dashboard"],
      ["SpectatorDashboardRoomListener.ts", "spectator-dashboard"],
      ["ContestWaitingRoomListener.ts", "contest-waiting"],
      ["MemberPrivateRoomListener.ts", "member-private"],
    ];

    expect(ports.map(([, room]) => room).sort()).toEqual(
      Object.keys(rooms).sort(),
    );
    ports.forEach(([file, room]) => {
      const source = readFileSync(
        join(__dirname, "../../src/port/output/sse", file),
        "utf-8",
      );
      const events = [...source.matchAll(/^ {2}([A-Z_]+): \(/gm)].map(
        (match) => match[1],
      );
      expect([file, events.sort()]).toEqual([
        file,
        Object.keys(rooms[room]).sort(),
      ]);
    });
  });
});
