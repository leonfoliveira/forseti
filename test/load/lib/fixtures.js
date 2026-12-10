import { config } from "./config.js";
import {
  createContest,
  rootSignIn,
  updateContest,
  uploadAttachment,
} from "./client.js";

const description = open("../../files/problem_description.pdf", "b");
const testCases = open("../../files/problem_test_cases.zip", "b");
const submissionCode = open("../../files/submission_code.py", "b");

export const PROBLEM_LETTERS = ["A", "B", "C"];

export const submissionFile = {
  filename: "submission_code.py",
  context: "SUBMISSION_CODE",
  contentType: "text/plain",
  content: submissionCode,
};

export function contestantLogin(runId, index) {
  return `contestant-${runId}-${index}`;
}

export function judgeLogin(runId, index) {
  return `judge-${runId}-${index}`;
}

function randomRunId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function setupContest({ contestants, judges = 0, problems = PROBLEM_LETTERS.length }) {
  const totalMembers = contestants + judges;
  if (totalMembers > config.maxMembers) {
    throw new Error(`A contest supports at most ${config.maxMembers} members, requested ${totalMembers}`);
  }

  const root = rootSignIn();
  const startAt = new Date(Date.now() + 60 * 60 * 1000);
  const endAt = new Date(startAt.getTime() + 24 * 60 * 60 * 1000);
  const runId = randomRunId();
  const slug = `load-${runId}`;
  const languages = ["PYTHON_312"];

  const created = createContest(root, {
    slug,
    title: `Load test ${slug}`,
    languages,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
  });

  const problemPayloads = PROBLEM_LETTERS.slice(0, problems).map((letter) => ({
    letter,
    color: "#336699",
    title: `Problem ${letter}`,
    description: {
      id: uploadAttachment(root, created.id, {
        filename: "problem_description.pdf",
        context: "PROBLEM_DESCRIPTION",
        contentType: "application/pdf",
        content: description,
      }),
    },
    timeLimitMs: 1000,
    memoryLimitMb: 256,
    testCases: {
      id: uploadAttachment(root, created.id, {
        filename: "problem_test_cases.zip",
        context: "PROBLEM_TEST_CASES",
        contentType: "application/zip",
        content: testCases,
      }),
    },
  }));

  const members = [];
  for (let i = 0; i < contestants; i++) {
    members.push({
      type: "CONTESTANT",
      name: `Contestant ${i}`,
      login: contestantLogin(runId, i),
      password: config.memberPassword,
    });
  }
  for (let i = 0; i < judges; i++) {
    members.push({
      type: "JUDGE",
      name: `Judge ${i}`,
      login: judgeLogin(runId, i),
      password: config.memberPassword,
    });
  }

  const updated = updateContest(root, created.id, {
    slug,
    title: created.title,
    languages,
    startAt: startAt.toISOString(),
    endAt: endAt.toISOString(),
    autoFreezeAt: null,
    ipCIDRs: [],
    settings: {
      isAutoJudgeEnabled: config.autoJudge,
      isClarificationEnabled: true,
      isPrintRequestEnabled: true,
      isSpectatorEnabled: true,
    },
    members,
    problems: problemPayloads,
  });

  return {
    root,
    runId,
    contestId: created.id,
    problemIds: updated.problems.map((problem) => problem.id),
  };
}
