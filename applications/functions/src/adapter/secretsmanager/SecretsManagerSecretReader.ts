import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

let client: SecretsManagerClient | undefined;
const cache = new Map<string, Promise<string>>();

/**
 * Returns the string value of a Secrets Manager secret. Values are cached for
 * the lifetime of the execution environment, so warm invocations skip the call.
 */
export function getSecretString(secretId: string): Promise<string> {
  let value = cache.get(secretId);
  if (value === undefined) {
    client ??= new SecretsManagerClient({});
    value = client
      .send(new GetSecretValueCommand({ SecretId: secretId }))
      .then((output) => {
        if (output.SecretString === undefined) {
          throw new Error(`Secret ${secretId} has no string value`);
        }
        return output.SecretString;
      });
    // A failed lookup must not stay cached: the next invocation retries it.
    value.catch(() => cache.delete(secretId));
    cache.set(secretId, value);
  }
  return value;
}

/** Clears the cache; for tests. */
export function clearSecretCache(): void {
  cache.clear();
  client = undefined;
}
