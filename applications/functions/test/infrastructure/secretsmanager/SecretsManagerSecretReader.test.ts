import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";
import { mockClient } from "aws-sdk-client-mock";
import {
  clearSecretCache,
  getSecretString,
} from "@/infrastructure/secretsmanager/SecretsManagerSecretReader";

const secretsManager = mockClient(SecretsManagerClient);

describe("getSecretString", () => {
  beforeEach(() => {
    secretsManager.reset();
    clearSecretCache();
  });

  it("returns and caches the secret value", async () => {
    secretsManager
      .on(GetSecretValueCommand, { SecretId: "arn:secret" })
      .resolves({ SecretString: "password" });

    expect(await getSecretString("arn:secret")).toBe("password");
    expect(await getSecretString("arn:secret")).toBe("password");

    expect(secretsManager.commandCalls(GetSecretValueCommand)).toHaveLength(1);
  });

  it("fails for a binary secret", async () => {
    secretsManager.on(GetSecretValueCommand).resolves({});

    await expect(getSecretString("arn:secret")).rejects.toThrow(
      "Secret arn:secret has no string value",
    );
  });

  it("does not cache a failure", async () => {
    secretsManager
      .on(GetSecretValueCommand)
      .rejectsOnce(new Error("throttled"))
      .resolves({ SecretString: "password" });

    await expect(getSecretString("arn:secret")).rejects.toThrow("throttled");
    expect(await getSecretString("arn:secret")).toBe("password");
  });
});
