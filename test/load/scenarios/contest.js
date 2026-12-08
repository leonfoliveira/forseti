import exec from "k6/execution";
import { group, sleep } from "k6";

import { config, numberEnv } from "../lib/config.js";
import {
  batchContestSignIn,
  createClarification,
  createSubmission,
  forceEndContest,
  forceStartContest,
  getDashboard,
  rootSignIn,
  uploadAttachment,
} from "../lib/client.js";
import { contestantLogin, judgeLogin, setupContest, submissionFile } from "../lib/fixtures.js";
import { contestProfile } from "../lib/profiles.js";

const profile = contestProfile(config.profile);
const judges = numberEnv("JUDGES", 2);
const submissionProbability = numberEnv("SUBMISSION_PROBABILITY", 0.1);
const clarificationProbability = numberEnv("CLARIFICATION_PROBABILITY", 0.02);
const totalDuration = profile.stages.map((stage) => stage.duration).join(" + ");

export const options = {
  setupTimeout: "10m",
  teardownTimeout: "2m",
  scenarios: {
    contestants: {
      executor: "ramping-vus",
      exec: "contestant",
      startVUs: 0,
      stages: profile.stages,
      gracefulRampDown: "30s",
    },
    spectators: {
      executor: "constant-arrival-rate",
      exec: "spectator",
      rate: profile.spectatorRate,
      timeUnit: "1s",
      duration: durationOf(profile.stages),
      preAllocatedVUs: Math.max(2, profile.spectatorRate),
      maxVUs: Math.max(10, profile.spectatorRate * 4),
    },
    judges: {
      executor: "constant-vus",
      exec: "judge",
      vus: Math.max(1, judges),
      duration: durationOf(profile.stages),
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
    "http_req_duration{name:dashboard_contestant}": ["p(95)<500", "p(99)<1500"],
    "http_req_duration{name:dashboard_spectator}": ["p(95)<500", "p(99)<1500"],
    "http_req_duration{name:dashboard_judge}": ["p(95)<800", "p(99)<2000"],
    "http_req_duration{name:sign_upload_attachment}": ["p(95)<500"],
    "http_req_duration{name:create_submission}": ["p(95)<800"],
    "http_req_duration{name:create_clarification}": ["p(95)<500"],
  },
};

function durationOf(stages) {
  const seconds = stages.reduce((total, stage) => total + toSeconds(stage.duration), 0);
  return `${seconds}s`;
}

function toSeconds(duration) {
  const match = /^(\d+)(s|m|h)$/.exec(duration);
  if (!match) {
    throw new Error(`Unsupported duration '${duration}'`);
  }
  const multiplier = { s: 1, m: 60, h: 3600 }[match[2]];
  return Number(match[1]) * multiplier;
}

function randomBetween([min, max]) {
  return min + Math.random() * (max - min);
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

export function setup() {
  console.log(`Profile '${config.profile}' (${totalDuration}) with ${profile.contestants} contestants and ${judges} judges`);
  const { root, runId, contestId, problemIds } = setupContest({ contestants: profile.contestants, judges });
  forceStartContest(root, contestId);

  const contestantLogins = Array.from({ length: profile.contestants }, (_, i) => contestantLogin(runId, i));
  const judgeLogins = Array.from({ length: judges }, (_, i) => judgeLogin(runId, i));

  return {
    contestId,
    problemIds,
    contestants: batchContestSignIn(contestId, contestantLogins, config.memberPassword),
    judges: batchContestSignIn(contestId, judgeLogins, config.memberPassword),
  };
}

export function contestant(data) {
  const session = data.contestants[(exec.vu.idInTest - 1) % data.contestants.length];

  group("contestant dashboard", () => {
    getDashboard(session, data.contestId, "contestant");
  });

  if (Math.random() < submissionProbability) {
    group("contestant submission", () => {
      const codeId = uploadAttachment(session, data.contestId, submissionFile, { strict: false });
      if (codeId) {
        createSubmission(session, data.contestId, pick(data.problemIds), "PYTHON_312", codeId);
      }
    });
  }

  if (Math.random() < clarificationProbability) {
    group("contestant clarification", () => {
      createClarification(session, data.contestId, pick(data.problemIds), "Is the input guaranteed to be valid?");
    });
  }

  sleep(randomBetween(profile.thinkTime));
}

export function spectator(data) {
  getDashboard(null, data.contestId, "spectator");
}

export function judge(data) {
  if (data.judges.length === 0) {
    return;
  }
  const session = data.judges[(exec.vu.idInTest - 1) % data.judges.length];
  getDashboard(session, data.contestId, "judge");
  sleep(randomBetween(profile.thinkTime));
}

export function teardown(data) {
  forceEndContest(rootSignIn(), data.contestId);
}
