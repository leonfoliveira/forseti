import { numberEnv } from "./config.js";

export function contestProfile(name) {
  const contestants = numberEnv("CONTESTANTS", null);
  const profiles = {
    smoke: {
      contestants: contestants ?? 3,
      stages: [{ duration: "30s", target: contestants ?? 3 }],
      spectatorRate: 1,
      thinkTime: [1, 3],
    },
    load: {
      contestants: contestants ?? 100,
      stages: [
        { duration: "2m", target: contestants ?? 100 },
        { duration: "5m", target: contestants ?? 100 },
        { duration: "1m", target: 0 },
      ],
      spectatorRate: 5,
      thinkTime: [5, 15],
    },
    stress: {
      contestants: contestants ?? 400,
      stages: [
        { duration: "2m", target: Math.round((contestants ?? 400) / 2) },
        { duration: "3m", target: Math.round((contestants ?? 400) / 2) },
        { duration: "2m", target: contestants ?? 400 },
        { duration: "3m", target: contestants ?? 400 },
        { duration: "1m", target: 0 },
      ],
      spectatorRate: 20,
      thinkTime: [2, 6],
    },
    spike: {
      contestants: contestants ?? 400,
      stages: [
        { duration: "10s", target: contestants ?? 400 },
        { duration: "2m", target: contestants ?? 400 },
        { duration: "10s", target: 0 },
      ],
      spectatorRate: 20,
      thinkTime: [1, 3],
    },
  };

  const profile = profiles[name];
  if (!profile) {
    throw new Error(`Unknown PROFILE '${name}', expected one of: ${Object.keys(profiles).join(", ")}`);
  }
  return profile;
}

export function signInProfile(name) {
  const members = numberEnv("CONTESTANTS", null);
  const profiles = {
    smoke: { members: members ?? 5, rate: 1, duration: "20s" },
    load: { members: members ?? 200, rate: 10, duration: "2m" },
    stress: { members: members ?? 500, rate: 50, duration: "2m" },
    spike: { members: members ?? 500, rate: 100, duration: "30s" },
  };

  const profile = profiles[name];
  if (!profile) {
    throw new Error(`Unknown PROFILE '${name}', expected one of: ${Object.keys(profiles).join(", ")}`);
  }
  return profile;
}
