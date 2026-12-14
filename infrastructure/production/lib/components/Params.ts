import * as cdk from "aws-cdk-lib";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

/** Characters that break connection strings and shell quoting. */
const PASSWORD_EXCLUDED_CHARACTERS = "\"'`,./;@\\^|~";

/**
 * The generated secrets: the root and core database passwords, the core cache
 * AUTH token, and the header value CloudFront sends to the core load balancer.
 * Core reads the root password through SSM, with the
 * /aws/reference/secretsmanager/<name> path.
 */
export class Params extends Component {
  public readonly rootPassword: secretsmanager.Secret;
  /** The name of rootPassword, which Core reads through SSM. */
  public readonly rootPasswordName: string;
  public readonly coreDbPassword: secretsmanager.Secret;
  public readonly coreCacheAuthToken: secretsmanager.Secret;
  public readonly coreOriginSecret: secretsmanager.Secret;

  constructor(scope: Construct, config: Config) {
    super(scope, "Params", config);

    this.rootPasswordName = this.resourceName("root-password");
    this.rootPassword = this.secret("RootPassword", "root-password", "Root user password", {
      passwordLength: 32,
      excludeCharacters: PASSWORD_EXCLUDED_CHARACTERS,
    });
    this.coreDbPassword = this.secret("CoreDBPassword", "db-password", "Core database master password", {
      passwordLength: 32,
      excludeCharacters: PASSWORD_EXCLUDED_CHARACTERS,
    });
    this.coreCacheAuthToken = this.secret("CoreCacheAuthToken", "cache-auth-token", "Core cache AUTH token", {
      passwordLength: 32,
      excludePunctuation: true,
    });
    this.coreOriginSecret = this.secret(
      "CoreOriginSecret",
      "core-origin-secret",
      "X-Origin-Verify header value CloudFront sends to the core load balancer",
      { passwordLength: 32, excludePunctuation: true },
    );
  }

  private secret(
    id: string,
    component: string,
    description: string,
    generateSecretString: secretsmanager.SecretStringGenerator,
  ): secretsmanager.Secret {
    const name = this.resourceName(component);
    const secret = new secretsmanager.Secret(this, id, {
      secretName: name,
      description,
      generateSecretString,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.nameTag(secret, name);
    return secret;
  }
}
