export const config = {
  apiUrl: __ENV.API_URL || "http://localhost:8080",
  rootPassword: __ENV.ROOT_PASSWORD || "forsetijudge",
  profile: __ENV.PROFILE || "smoke",
  autoJudge: __ENV.AUTO_JUDGE === "true",
  memberPassword: "load-test",
  maxMembers: 500,
};

export function numberEnv(name, defaultValue) {
  const value = __ENV[name];
  if (value === undefined || value === "") {
    return defaultValue;
  }
  const parsed = Number(value);
  if (Number.isNaN(parsed)) {
    throw new Error(`${name} must be a number, got '${value}'`);
  }
  return parsed;
}
