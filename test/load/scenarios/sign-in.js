import exec from "k6/execution";

import { config } from "../lib/config.js";
import { contestSignIn, deleteContest, rootSignIn } from "../lib/client.js";
import { contestantLogin, setupContest } from "../lib/fixtures.js";
import { signInProfile } from "../lib/profiles.js";

const profile = signInProfile(config.profile);

export const options = {
  setupTimeout: "10m",
  teardownTimeout: "2m",
  scenarios: {
    sign_in: {
      executor: "constant-arrival-rate",
      rate: profile.rate,
      timeUnit: "1s",
      duration: profile.duration,
      preAllocatedVUs: Math.max(5, profile.rate),
      maxVUs: Math.max(20, profile.rate * 5),
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    checks: ["rate>0.99"],
    "http_req_duration{name:contest_sign_in}": ["p(95)<1000", "p(99)<2500"],
  },
};

export function setup() {
  console.log(`Profile '${config.profile}': ${profile.rate} sign-ins/s for ${profile.duration} across ${profile.members} contestants`);
  const { runId, contestId } = setupContest({ contestants: profile.members, problems: 1 });
  return { runId, contestId };
}

export default function (data) {
  const index = exec.scenario.iterationInTest % profile.members;
  contestSignIn(data.contestId, contestantLogin(data.runId, index), config.memberPassword);
}

export function teardown(data) {
  deleteContest(rootSignIn(), data.contestId);
}
