import type { Node } from "constructs";

export type PriceClass = "PriceClass_100" | "PriceClass_200" | "PriceClass_All";

/**
 * Settings of the production environment. Every value is read from the CDK
 * context (`cdk.json`, or `-c <key>=<value>` on the command line, which wins),
 * under the key of the same name, and falls back to the default below. Values
 * without a default are required.
 */
export interface Config {
  readonly appName: string;
  readonly environment: string;
  /** The account to deploy to; the CLI credentials' account when unset. */
  readonly account?: string;
  /** The region of the main stack; the edge stack is in us-east-1, for CloudFront. */
  readonly region: string;

  /** The domain of the existing Route 53 public hosted zone. */
  readonly domainName: string;
  /** The ID of the Route 53 public hosted zone of `domainName`. */
  readonly hostedZoneId: string;
  /** The ID of the com.amazonaws.global.cloudfront.origin-facing managed prefix list in `region`. */
  readonly cloudFrontPrefixListId: string;
  /** The release tag: the version the applications report, and the tag of the sandbox images in the autojudge AMI. */
  readonly appVersion: string;
  /** The autojudge AMI built by Packer for `appVersion`. */
  readonly autojudgeAmiId: string;
  /** The email address subscribed to the alerts topic; empty for no subscription. */
  readonly alertEmail: string;

  readonly natInstanceType: string;

  /** Sign-in requests (POST to a path ending in :sign-in) from one IP in 5 minutes. */
  readonly coreSignInRateLimit: number;
  /** API requests from one IP in 5 minutes. */
  readonly coreRateLimit: number;
  /** IPv4 CIDR blocks that skip every web ACL rule, the rate limits included. */
  readonly coreAllowedIpCidrs: string[];

  /** The RDS instance class of the core database, e.g. db.t3.micro. */
  readonly coreDbInstanceClass: string;
  readonly coreDbBackupRetentionDays: number;
  /** The ElastiCache node type of the core cache, e.g. cache.t3.micro. */
  readonly coreCacheNodeType: string;

  /** The AWS Distro for OpenTelemetry collector image, run as a sidecar of Core and Autojudge. */
  readonly adotImage: string;

  /** The x86_64 instance type of the Core hosts; it needs 2 vCPUs and room for coreTaskMemory. */
  readonly coreInstanceType: string;
  /** The MiB of each Core task; the JVM heap gets 65% of it. */
  readonly coreTaskMemory: number;
  /**
   * The default of the CoreMinCount stack parameter, used when the stack is
   * created. It stays a stack parameter so that pause and resume can change it
   * without the rest of the configuration.
   */
  readonly coreMinCount: number;
  readonly coreMaxCount: number;
  readonly coreCloudFrontPriceClass: PriceClass;

  /** The x86_64 instance type of the Autojudge hosts. */
  readonly autojudgeInstanceType: string;
  /** The MiB of each Autojudge task (ADOT and the worker); sandboxes use the rest of the host. */
  readonly autojudgeTaskMemory: number;
  /** The default of the AutojudgeMinCount stack parameter (see coreMinCount). */
  readonly autojudgeMinCount: number;
  readonly autojudgeMaxCount: number;
  /** Submissions in submission-queue per Autojudge instance. */
  readonly autojudgeDesiredSubmissionsByInstance: number;

  readonly webappCloudFrontPriceClass: PriceClass;

  /** 5XX responses (Core or the ALB) in 5 minutes that raise the Core 5XX alarm. */
  readonly core5xxThreshold: number;
  /** The p95 Core response time, in seconds, that raises the Core latency alarm. */
  readonly coreLatencyThresholdSeconds: number;
  /** The age of the oldest submission-queue message that raises the Autojudge stalled alarm. */
  readonly submissionAgeThresholdSeconds: number;
  /** The free storage of the database under which its storage alarm is raised. */
  readonly coreDbFreeStorageThresholdBytes: number;

  /** The monthly cost budget in USD. */
  readonly monthlyBudgetUsd: number;
  /** The number of days the trail bucket keeps CloudTrail log files. */
  readonly trailRetentionDays: number;
  /** Whether to create the GuardDuty detector; a region allows only one. */
  readonly guardDutyEnabled: boolean;
  /** Whether to create the account IAM Access Analyzer; a region allows only one. */
  readonly accessAnalyzerEnabled: boolean;
}

const defaults = {
  appName: "forseti",
  environment: "production",
  region: "us-east-2",
  alertEmail: "",
  natInstanceType: "t3.micro",
  coreSignInRateLimit: 1000,
  coreRateLimit: 5000,
  coreAllowedIpCidrs: [] as string[],
  coreDbInstanceClass: "db.t3.micro",
  coreDbBackupRetentionDays: 7,
  coreCacheNodeType: "cache.t3.micro",
  adotImage: "public.ecr.aws/aws-observability/aws-otel-collector:v0.51.0",
  coreInstanceType: "t3.small",
  coreTaskMemory: 1792,
  coreMinCount: 1,
  coreMaxCount: 2,
  coreCloudFrontPriceClass: "PriceClass_100" as PriceClass,
  autojudgeInstanceType: "t3.small",
  autojudgeTaskMemory: 384,
  autojudgeMinCount: 1,
  autojudgeMaxCount: 2,
  autojudgeDesiredSubmissionsByInstance: 5,
  webappCloudFrontPriceClass: "PriceClass_100" as PriceClass,
  core5xxThreshold: 10,
  coreLatencyThresholdSeconds: 2,
  submissionAgeThresholdSeconds: 600,
  coreDbFreeStorageThresholdBytes: 2147483648,
  monthlyBudgetUsd: 100,
  trailRetentionDays: 90,
  guardDutyEnabled: true,
  accessAnalyzerEnabled: true,
};

const priceClasses: PriceClass[] = ["PriceClass_100", "PriceClass_200", "PriceClass_All"];

/**
 * Reads and validates the configuration from the context of `node` (the app).
 * Throws one error listing every invalid or missing value.
 */
export function loadConfig(node: Node): Config {
  const errors: string[] = [];

  const raw = (key: string): unknown => node.tryGetContext(key);

  const string = (key: string, fallback?: string, pattern?: RegExp): string => {
    const value = raw(key);
    const result = value === undefined || value === null ? fallback : String(value);
    if (result === undefined) {
      errors.push(`${key} is required (pass -c ${key}=<value>)`);
      return "";
    }
    if (pattern && !pattern.test(result)) {
      errors.push(`${key} must match ${pattern}, got "${result}"`);
    }
    return result;
  };

  const number = (key: string, fallback: number, min?: number, max?: number): number => {
    const value = raw(key);
    const result = value === undefined || value === null || value === "" ? fallback : Number(value);
    if (!Number.isFinite(result)) {
      errors.push(`${key} must be a number, got "${String(value)}"`);
    } else if ((min !== undefined && result < min) || (max !== undefined && result > max)) {
      errors.push(`${key} must be between ${min ?? "-inf"} and ${max ?? "inf"}, got ${result}`);
    }
    return result;
  };

  const boolean = (key: string, fallback: boolean): boolean => {
    const value = raw(key);
    if (value === undefined || value === null || value === "") return fallback;
    if (value === true || value === "true") return true;
    if (value === false || value === "false") return false;
    errors.push(`${key} must be true or false, got "${String(value)}"`);
    return fallback;
  };

  // A comma-separated string (from -c) or a JSON array (from cdk.json).
  const list = (key: string, fallback: string[]): string[] => {
    const value = raw(key);
    if (value === undefined || value === null) return fallback;
    const items = Array.isArray(value) ? value.map(String) : String(value).split(",");
    return items.map((item) => item.trim()).filter((item) => item !== "");
  };

  const priceClass = (key: string, fallback: PriceClass): PriceClass => {
    const value = string(key, fallback);
    if (!priceClasses.includes(value as PriceClass)) {
      errors.push(`${key} must be one of ${priceClasses.join(", ")}, got "${value}"`);
    }
    return value as PriceClass;
  };

  const instanceType = /^[a-z0-9]+\.[a-z0-9]+$/;

  const account = raw("account");
  const config: Config = {
    appName: string("appName", defaults.appName, /^[a-z][a-z0-9-]*$/),
    environment: string("environment", defaults.environment, /^[a-z][a-z0-9-]*$/),
    account: account === undefined || account === null || account === "" ? undefined : String(account),
    region: string("region", defaults.region),

    domainName: string("domainName"),
    hostedZoneId: string("hostedZoneId", undefined, /^Z[A-Z0-9]+$/),
    cloudFrontPrefixListId: string("cloudFrontPrefixListId", undefined, /^pl-[a-f0-9]+$/),
    appVersion: string("appVersion", undefined, /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/),
    autojudgeAmiId: string("autojudgeAmiId", undefined, /^ami-[a-f0-9]+$/),
    alertEmail: string("alertEmail", defaults.alertEmail),

    natInstanceType: string("natInstanceType", defaults.natInstanceType, instanceType),

    coreSignInRateLimit: number("coreSignInRateLimit", defaults.coreSignInRateLimit, 10),
    coreRateLimit: number("coreRateLimit", defaults.coreRateLimit, 10),
    coreAllowedIpCidrs: list("coreAllowedIpCidrs", defaults.coreAllowedIpCidrs),

    coreDbInstanceClass: string("coreDbInstanceClass", defaults.coreDbInstanceClass, /^db\.[a-z0-9]+\.[a-z0-9]+$/),
    coreDbBackupRetentionDays: number("coreDbBackupRetentionDays", defaults.coreDbBackupRetentionDays, 1, 35),
    coreCacheNodeType: string("coreCacheNodeType", defaults.coreCacheNodeType, /^cache\.[a-z0-9]+\.[a-z0-9]+$/),

    adotImage: string("adotImage", defaults.adotImage),

    coreInstanceType: string("coreInstanceType", defaults.coreInstanceType, instanceType),
    coreTaskMemory: number("coreTaskMemory", defaults.coreTaskMemory, 768),
    coreMinCount: number("coreMinCount", defaults.coreMinCount, 0),
    coreMaxCount: number("coreMaxCount", defaults.coreMaxCount, 2),
    coreCloudFrontPriceClass: priceClass("coreCloudFrontPriceClass", defaults.coreCloudFrontPriceClass),

    autojudgeInstanceType: string("autojudgeInstanceType", defaults.autojudgeInstanceType, instanceType),
    autojudgeTaskMemory: number("autojudgeTaskMemory", defaults.autojudgeTaskMemory, 256),
    autojudgeMinCount: number("autojudgeMinCount", defaults.autojudgeMinCount, 0, 20),
    autojudgeMaxCount: number("autojudgeMaxCount", defaults.autojudgeMaxCount, 2, 20),
    autojudgeDesiredSubmissionsByInstance: number(
      "autojudgeDesiredSubmissionsByInstance",
      defaults.autojudgeDesiredSubmissionsByInstance,
      1,
    ),

    webappCloudFrontPriceClass: priceClass("webappCloudFrontPriceClass", defaults.webappCloudFrontPriceClass),

    core5xxThreshold: number("core5xxThreshold", defaults.core5xxThreshold, 1),
    coreLatencyThresholdSeconds: number("coreLatencyThresholdSeconds", defaults.coreLatencyThresholdSeconds, 0),
    submissionAgeThresholdSeconds: number("submissionAgeThresholdSeconds", defaults.submissionAgeThresholdSeconds, 60),
    coreDbFreeStorageThresholdBytes: number(
      "coreDbFreeStorageThresholdBytes",
      defaults.coreDbFreeStorageThresholdBytes,
      0,
    ),

    monthlyBudgetUsd: number("monthlyBudgetUsd", defaults.monthlyBudgetUsd, 1),
    trailRetentionDays: number("trailRetentionDays", defaults.trailRetentionDays, 1),
    guardDutyEnabled: boolean("guardDutyEnabled", defaults.guardDutyEnabled),
    accessAnalyzerEnabled: boolean("accessAnalyzerEnabled", defaults.accessAnalyzerEnabled),
  };

  if (config.coreMinCount > config.coreMaxCount) {
    errors.push(`coreMinCount (${config.coreMinCount}) must be at most coreMaxCount (${config.coreMaxCount})`);
  }
  if (config.autojudgeMinCount > config.autojudgeMaxCount) {
    errors.push(
      `autojudgeMinCount (${config.autojudgeMinCount}) must be at most autojudgeMaxCount (${config.autojudgeMaxCount})`,
    );
  }
  for (const cidr of config.coreAllowedIpCidrs) {
    if (!/^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/.test(cidr)) {
      errors.push(`coreAllowedIpCidrs must hold IPv4 CIDR blocks, got "${cidr}"`);
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid configuration:\n  - ${errors.join("\n  - ")}`);
  }
  return config;
}
