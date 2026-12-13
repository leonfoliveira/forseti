import { randomUUID } from "crypto";

import { AttachmentContext } from "@/domain/enumerate/AttachmentContext";
import { AutoJudgeMode } from "@/domain/enumerate/AutoJudgeMode";
import { MemberType } from "@/domain/enumerate/MemberType";
import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { CreateAnnouncementRequestDTO } from "@/port/dto/request/announcement/CreateAnnouncementRequestDTO";
import { GetUploadSignedUrlRequest } from "@/port/dto/request/attachment/GetUploadSignedUrlRequest";
import { AuthenticateRequestDTO } from "@/port/dto/request/authentication/AuthenticateRequestDTO";
import { UpdateContestRequestDTO } from "@/port/dto/request/contest/UpdateContestRequestDTO";
import { CreatePrintRequestRequestDTO } from "@/port/dto/request/printRequest/CreatePrintRequestRequestDTO";
import { UpdateStatusPrintRequestRequestDTO } from "@/port/dto/request/printRequest/UpdateStatusPrintRequestRequestDTO";
import { CreateSubmissionRequestDTO } from "@/port/dto/request/submission/CreateSubmissionRequestDTO";
import { ResubmitSubmissionsRequestDTO } from "@/port/dto/request/submission/ResubmitSubmissionsRequestDTO";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { SignedDownloadAttachmentResponseDTO } from "@/port/dto/response/attachment/SignedDownloadAttachmentResponseDTO";
import { SignedUploadAttachmentResponseDTO } from "@/port/dto/response/attachment/SignedUploadAttachmentResponseDTO";
import { BalloonResponseDTO } from "@/port/dto/response/balloon/BalloonResponseDTO";
import { ClarificationResponseDTO } from "@/port/dto/response/clarification/ClarificationResponseDTO";
import { ContestResponseDTO } from "@/port/dto/response/contest/ContestResponseDTO";
import { ContestUpdatedPayloadDTO } from "@/port/dto/response/contest/ContestUpdatedPayloadDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { AdminDashboardResponseDTO } from "@/port/dto/response/dashboard/AdminDashboardResponseDTO";
import { AuditorDashboardResponseDTO } from "@/port/dto/response/dashboard/AuditorDashboardResponseDTO";
import { ContestantDashboardResponseDTO } from "@/port/dto/response/dashboard/ContestantDashboardResponseDTO";
import { JudgeDashboardResponseDTO } from "@/port/dto/response/dashboard/JudgeDashboardResponseDTO";
import { SpectatorDashboardResponseDTO } from "@/port/dto/response/dashboard/SpectatorDashboardResponseDTO";
import { StaffDashboardResponseDTO } from "@/port/dto/response/dashboard/StaffDashboardResponseDTO";
import { ExecutionResponseDTO } from "@/port/dto/response/execution/ExecutionResponseDTO";
import { LeaderboardCellResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardCellResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";
import { MemberWithLoginResponseDTO } from "@/port/dto/response/member/MemberWithLoginResponseDTO";
import { PrintRequestResponseDTO } from "@/port/dto/response/printRequest/PrintRequestResponseDTO";
import { ProblemResponseDTO } from "@/port/dto/response/problem/ProblemResponseDTO";
import { ProblemWithTestCasesResponseDTO } from "@/port/dto/response/problem/ProblemWithTestCasesResponseDTO";
import { SessionResponseDTO } from "@/port/dto/response/session/SessionResponseDTO";
import { SubmissionResponseDTO } from "@/port/dto/response/submission/SubmissionResponseDTO";
import { SubmissionWithCodeAndExecutionsResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeAndExecutionsResponseDTO";
import { SubmissionWithCodeResponseDTO } from "@/port/dto/response/submission/SubmissionWithCodeResponseDTO";

const createdAt = "2026-01-01T00:00:00.000Z";

export const MockAttachmentResponseDTO = (
  overrides: Partial<AttachmentResponseDTO> = {},
): AttachmentResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  filename: "file.txt",
  contentType: "text/plain",
  context: AttachmentContext.PROBLEM_DESCRIPTION,
  version: 1,
  ...overrides,
});

export const MockSignedDownloadAttachmentResponseDTO = (
  overrides: Partial<SignedDownloadAttachmentResponseDTO> = {},
): SignedDownloadAttachmentResponseDTO => ({
  attachment: MockAttachmentResponseDTO(),
  downloadUrl: "https://example.test/download",
  ...overrides,
});

export const MockSignedUploadAttachmentResponseDTO = (
  overrides: Partial<SignedUploadAttachmentResponseDTO> = {},
): SignedUploadAttachmentResponseDTO => ({
  attachment: MockAttachmentResponseDTO(),
  uploadUrl: "https://example.test/upload",
  ...overrides,
});

export const MockContestUpdatedPayloadDTO = (
  overrides: Partial<ContestUpdatedPayloadDTO> = {},
): ContestUpdatedPayloadDTO => ({
  slug: "spring-cup",
  memberId: randomUUID(),
  ...overrides,
});

export const MockContestResponseDTO = (
  overrides: Partial<ContestResponseDTO> = {},
): ContestResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  slug: "test-slug",
  title: "Test contest",
  languages: [SubmissionLanguage.CPP_17],
  startAt: "2026-01-01T00:00:00.000Z",
  endAt: "2026-01-01T02:00:00.000Z",
  autoFreezeAt: "2026-01-01T01:00:00.000Z",
  frozenAt: "2026-01-01T01:30:00.000Z",
  ipCIDRs: ["0.0.0.0/0"],
  settings: {
    autoJudgeMode: AutoJudgeMode.ENABLED,
    isClarificationEnabled: true,
    isPrintRequestEnabled: true,
    isBalloonEnabled: true,
    isSpectatorEnabled: true,
  },
  version: 1,
  ...overrides,
});

export const MockMemberResponseDTO = (
  overrides: Partial<MemberResponseDTO> = {},
): MemberResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  type: MemberType.CONTESTANT,
  name: "Ada Lovelace",
  version: 1,
  ...overrides,
});

export const MockMemberWithLoginResponseDTO = (
  overrides: Partial<MemberWithLoginResponseDTO> = {},
): MemberWithLoginResponseDTO => ({
  ...MockMemberResponseDTO(),
  login: "ada",
  ...overrides,
});

export const MockProblemResponseDTO = (
  overrides: Partial<ProblemResponseDTO> = {},
): ProblemResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  letter: "A",
  color: "#336699",
  title: "First problem",
  description: MockAttachmentResponseDTO(),
  timeLimit: 1000,
  memoryLimit: 256,
  version: 1,
  ...overrides,
});

export const MockProblemWithTestCasesResponseDTO = (
  overrides: Partial<ProblemWithTestCasesResponseDTO> = {},
): ProblemWithTestCasesResponseDTO => ({
  ...MockProblemResponseDTO(),
  testCases: MockAttachmentResponseDTO({
    context: AttachmentContext.PROBLEM_TEST_CASES,
  }),
  checkerType: ProblemCheckerType.TOKENS,
  floatTolerance: null,
  checker: null,
  checkerLanguage: null,
  ...overrides,
});

export const MockSubmissionResponseDTO = (
  overrides: Partial<SubmissionResponseDTO> = {},
): SubmissionResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  problemId: randomUUID(),
  memberId: randomUUID(),
  language: SubmissionLanguage.CPP_17,
  status: SubmissionStatus.JUDGED,
  answer: SubmissionAnswer.ACCEPTED,
  version: 1,
  ...overrides,
});

export const MockSubmissionWithCodeResponseDTO = (
  overrides: Partial<SubmissionWithCodeResponseDTO> = {},
): SubmissionWithCodeResponseDTO => ({
  ...MockSubmissionResponseDTO(),
  code: MockAttachmentResponseDTO({
    filename: "solution.cpp",
    context: AttachmentContext.SUBMISSION_CODE,
  }),
  ...overrides,
});

export const MockSubmissionWithCodeAndExecutionsResponseDTO = (
  overrides: Partial<SubmissionWithCodeAndExecutionsResponseDTO> = {},
): SubmissionWithCodeAndExecutionsResponseDTO => ({
  ...MockSubmissionWithCodeResponseDTO(),
  executions: [MockExecutionResponseDTO()],
  ...overrides,
});

export const MockExecutionResponseDTO = (
  overrides: Partial<ExecutionResponseDTO> = {},
): ExecutionResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  answer: SubmissionAnswer.ACCEPTED,
  totalTestCases: 10,
  approvedTestCases: 10,
  maxCpuTimeMs: 1000,
  maxClockTimeMs: 1000,
  maxPeakMemoryKb: 1024,
  output: MockAttachmentResponseDTO({
    id: randomUUID(),
    filename: "output.zip",
  }),
  version: 1,
  ...overrides,
});

export const MockLeaderboardCellResponseDTO = (
  overrides: Partial<LeaderboardCellResponseDTO> = {},
): LeaderboardCellResponseDTO => ({
  memberId: randomUUID(),
  problemId: randomUUID(),
  isAccepted: false,
  wrongSubmissions: 0,
  judgingSubmissions: 0,
  penalty: 0,
  ...overrides,
});

export const MockLeaderboardResponseDTO = (
  overrides: Partial<LeaderboardResponseDTO> = {},
): LeaderboardResponseDTO => ({
  isFrozen: false,
  rows: [
    {
      overallRank: 1,
      rank: 1,
      memberId: randomUUID(),
      score: 0,
      penalty: 0,
      cells: [
        {
          memberId: randomUUID(),
          problemId: randomUUID(),
          isAccepted: false,
          wrongSubmissions: 0,
          judgingSubmissions: 0,
          penalty: 0,
        },
      ],
    },
  ],
  ...overrides,
});

export const MockAnnouncementResponseDTO = (
  overrides: Partial<AnnouncementResponseDTO> = {},
): AnnouncementResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  memberId: randomUUID(),
  text: "This is an announcement.",
  version: 1,
  ...overrides,
});

export const MockContestWithMembersAndProblemsDTO = (
  overrides: Partial<ContestWithMembersAndProblemsResponseDTO> = {},
): ContestWithMembersAndProblemsResponseDTO => ({
  ...MockContestResponseDTO(),
  members: [MockMemberWithLoginResponseDTO()],
  problems: [MockProblemWithTestCasesResponseDTO()],
  ...overrides,
});

export const MockClarificationResponseDTO = (
  overrides: Partial<ClarificationResponseDTO> = {},
): ClarificationResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  problemId: randomUUID(),
  memberId: randomUUID(),
  text: "What is the meaning of life?",
  answer: {
    memberId: randomUUID(),
    text: "The meaning of life is 42.",
    createdAt,
  },
  isPublic: false,
  version: 1,
  ...overrides,
});

export const MockSessionResponseDTO = (
  overrides: Partial<SessionResponseDTO> = {},
): SessionResponseDTO => ({
  id: randomUUID(),
  contestId: randomUUID(),
  member: {
    id: randomUUID(),
    name: "Ada Lovelace",
    type: MemberType.CONTESTANT,
  },
  csrfToken: randomUUID(),
  expiresAt: "2026-01-01T01:00:00.000Z",
  ...overrides,
});

/**
 * Builds the entities shared by the dashboard mocks, with every reference pointing at the dashboard's own
 * members and problems, as the API does. The optional staff member authors announcements and answers.
 */
function linkedDashboardEntities<
  M extends MemberResponseDTO,
  P extends ProblemResponseDTO,
>(member: M, problem: P, staff?: M) {
  const author = staff ?? member;
  return {
    members: staff ? [member, staff] : [member],
    problems: [problem],
    submission: { memberId: member.id, problemId: problem.id },
    announcement: MockAnnouncementResponseDTO({ memberId: author.id }),
    clarification: MockClarificationResponseDTO({
      memberId: member.id,
      problemId: problem.id,
      answer: {
        memberId: author.id,
        text: "The meaning of life is 42.",
        createdAt,
      },
    }),
    printRequest: MockPrintRequestResponseDTO({ memberId: member.id }),
    balloon: MockBalloonResponseDTO({
      memberId: member.id,
      problemId: problem.id,
    }),
    leaderboard: MockLeaderboardResponseDTO({
      rows: [
        {
          overallRank: 1,
          rank: 1,
          memberId: member.id,
          score: 0,
          penalty: 0,
          cells: [
            {
              memberId: member.id,
              problemId: problem.id,
              isAccepted: false,
              wrongSubmissions: 0,
              judgingSubmissions: 0,
              penalty: 0,
            },
          ],
        },
      ],
    }),
  };
}

export const MockAdminDashboardResponseDTO = (
  overrides: Partial<AdminDashboardResponseDTO> = {},
): AdminDashboardResponseDTO => {
  const linked = linkedDashboardEntities(
    MockMemberWithLoginResponseDTO(),
    MockProblemWithTestCasesResponseDTO(),
    MockMemberWithLoginResponseDTO({ type: MemberType.ADMIN, name: "Admin" }),
  );
  return {
    contest: MockContestResponseDTO(),
    frozenLeaderboard: linked.leaderboard,
    leaderboard: linked.leaderboard,
    members: linked.members,
    problems: linked.problems,
    submissions: [
      MockSubmissionWithCodeAndExecutionsResponseDTO(linked.submission),
    ],
    announcements: [linked.announcement],
    clarifications: [linked.clarification],
    printRequests: [linked.printRequest],
    balloons: [linked.balloon],
    ...overrides,
  };
};

export const MockContestantDashboardResponseDTO = (
  overrides: Partial<ContestantDashboardResponseDTO> = {},
): ContestantDashboardResponseDTO => {
  const linked = linkedDashboardEntities(
    MockMemberResponseDTO(),
    MockProblemResponseDTO(),
  );
  return {
    contest: MockContestResponseDTO(),
    leaderboard: linked.leaderboard,
    members: linked.members,
    problems: linked.problems,
    submissions: [MockSubmissionResponseDTO(linked.submission)],
    memberSubmissions: [MockSubmissionWithCodeResponseDTO(linked.submission)],
    announcements: [linked.announcement],
    clarifications: [linked.clarification],
    printRequests: [linked.printRequest],
    ...overrides,
  };
};

export const MockSpectatorDashboardResponseDTO = (
  overrides: Partial<SpectatorDashboardResponseDTO> = {},
): SpectatorDashboardResponseDTO => {
  const linked = linkedDashboardEntities(
    MockMemberResponseDTO(),
    MockProblemResponseDTO(),
  );
  return {
    contest: MockContestResponseDTO(),
    leaderboard: linked.leaderboard,
    members: linked.members,
    problems: linked.problems,
    submissions: [MockSubmissionResponseDTO(linked.submission)],
    announcements: [linked.announcement],
    clarifications: [linked.clarification],
    ...overrides,
  };
};

export const MockJudgeDashboardResponseDTO = (
  overrides: Partial<JudgeDashboardResponseDTO> = {},
): JudgeDashboardResponseDTO => {
  const linked = linkedDashboardEntities<
    MemberResponseDTO,
    ProblemWithTestCasesResponseDTO
  >(
    MockMemberResponseDTO(),
    MockProblemWithTestCasesResponseDTO(),
    MockMemberResponseDTO({ type: MemberType.JUDGE, name: "Judge" }),
  );
  return {
    contest: MockContestResponseDTO(),
    frozenLeaderboard: linked.leaderboard,
    leaderboard: linked.leaderboard,
    members: linked.members,
    problems: linked.problems,
    submissions: [
      MockSubmissionWithCodeAndExecutionsResponseDTO(linked.submission),
    ],
    announcements: [linked.announcement],
    clarifications: [linked.clarification],
    ...overrides,
  };
};

export const MockAuditorDashboardResponseDTO = (
  overrides: Partial<AuditorDashboardResponseDTO> = {},
): AuditorDashboardResponseDTO => {
  const linked = linkedDashboardEntities<
    MemberResponseDTO,
    ProblemWithTestCasesResponseDTO
  >(
    MockMemberResponseDTO(),
    MockProblemWithTestCasesResponseDTO(),
    MockMemberResponseDTO({ type: MemberType.AUDITOR, name: "Auditor" }),
  );
  return {
    contest: MockContestResponseDTO(),
    frozenLeaderboard: linked.leaderboard,
    leaderboard: linked.leaderboard,
    members: linked.members,
    problems: linked.problems,
    submissions: [
      MockSubmissionWithCodeAndExecutionsResponseDTO(linked.submission),
    ],
    announcements: [linked.announcement],
    clarifications: [linked.clarification],
    printRequests: [linked.printRequest],
    balloons: [linked.balloon],
    ...overrides,
  };
};

export const MockStaffDashboardResponseDTO = (
  overrides: Partial<StaffDashboardResponseDTO> = {},
): StaffDashboardResponseDTO => {
  const linked = linkedDashboardEntities(
    MockMemberResponseDTO(),
    MockProblemResponseDTO(),
    MockMemberResponseDTO({ type: MemberType.STAFF, name: "Staff" }),
  );
  return {
    contest: MockContestResponseDTO(),
    leaderboard: linked.leaderboard,
    frozenLeaderboard: linked.leaderboard,
    members: linked.members,
    problems: linked.problems,
    submissions: [MockSubmissionWithCodeResponseDTO(linked.submission)],
    announcements: [linked.announcement],
    clarifications: [linked.clarification],
    printRequests: [linked.printRequest],
    balloons: [linked.balloon],
    ...overrides,
  };
};

export const MockPrintRequestResponseDTO = (
  overrides: Partial<PrintRequestResponseDTO> = {},
): PrintRequestResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  memberId: randomUUID(),
  attachment: MockAttachmentResponseDTO({ filename: "main.cpp" }),
  status: PrintRequestStatus.PENDING,
  version: 1,
  ...overrides,
});

export const MockBalloonResponseDTO = (
  overrides: Partial<BalloonResponseDTO> = {},
): BalloonResponseDTO => ({
  id: randomUUID(),
  createdAt,
  updatedAt: createdAt,
  memberId: randomUUID(),
  problemId: randomUUID(),
  submissionId: randomUUID(),
  submittedAt: createdAt,
  deliveredAt: null,
  version: 1,
  ...overrides,
});

export const MockAuthenticateRequestDTO = (
  overrides: Partial<AuthenticateRequestDTO> = {},
): AuthenticateRequestDTO => ({
  login: "ada",
  password: "secret",
  ...overrides,
});

export const MockCreateAnnouncementRequestDTO = (
  overrides: Partial<CreateAnnouncementRequestDTO> = {},
): CreateAnnouncementRequestDTO => ({
  text: "New Announcement",
  ...overrides,
});

export const MockResubmitSubmissionsRequestDTO = (
  overrides: Partial<ResubmitSubmissionsRequestDTO> = {},
): ResubmitSubmissionsRequestDTO => ({
  memberId: randomUUID(),
  problemId: null,
  status: SubmissionStatus.FAILED,
  ...overrides,
});

export const MockCreateSubmissionRequestDTO = (
  overrides: Partial<CreateSubmissionRequestDTO> = {},
): CreateSubmissionRequestDTO => ({
  problemId: randomUUID(),
  language: SubmissionLanguage.CPP_17,
  code: MockAttachmentResponseDTO({
    context: AttachmentContext.SUBMISSION_CODE,
  }),
  ...overrides,
});

export const MockGetUploadSignedUrlRequest = (
  overrides: Partial<GetUploadSignedUrlRequest> = {},
): GetUploadSignedUrlRequest => ({
  filename: "file.txt",
  context: AttachmentContext.PROBLEM_DESCRIPTION,
  contentType: "text/plain",
  size: 8,
  ...overrides,
});

export const MockUpdateContestRequestDTO = (
  overrides: Partial<UpdateContestRequestDTO> = {},
): UpdateContestRequestDTO => ({
  version: 1,
  slug: "test-slug",
  title: "Test contest",
  languages: [SubmissionLanguage.CPP_17],
  startAt: "2026-01-01T00:00:00.000Z",
  endAt: "2026-01-01T02:00:00.000Z",
  ipCIDRs: ["0.0.0.0/0"],
  settings: {
    autoJudgeMode: AutoJudgeMode.ENABLED,
    isSpectatorEnabled: true,
    isClarificationEnabled: true,
    isPrintRequestEnabled: true,
    isBalloonEnabled: true,
  },
  members: [
    { type: MemberType.CONTESTANT, name: "Ada Lovelace", login: "ada" },
  ],
  problems: [
    {
      letter: "A",
      color: "#336699",
      title: "First problem",
      description: MockAttachmentResponseDTO(),
      timeLimitMs: 1000,
      memoryLimitMb: 256,
      testCases: MockAttachmentResponseDTO({
        context: AttachmentContext.PROBLEM_TEST_CASES,
      }),
      checkerType: ProblemCheckerType.TOKENS,
      floatTolerance: null,
      checker: null,
      checkerLanguage: null,
    },
  ],
  ...overrides,
});

export const MockCreatePrintRequestRequestDTO = (
  overrides: Partial<CreatePrintRequestRequestDTO> = {},
): CreatePrintRequestRequestDTO => ({
  attachmentId: randomUUID(),
  ...overrides,
});

export const MockUpdateStatusPrintRequestRequestDTO = (
  overrides: Partial<UpdateStatusPrintRequestRequestDTO> = {},
): UpdateStatusPrintRequestRequestDTO => ({
  version: 1,
  status: PrintRequestStatus.PENDING,
  ...overrides,
});
