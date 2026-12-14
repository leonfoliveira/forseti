import * as cdk from "aws-cdk-lib";
import * as accessanalyzer from "aws-cdk-lib/aws-accessanalyzer";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as cloudtrail from "aws-cdk-lib/aws-cloudtrail";
import * as events from "aws-cdk-lib/aws-events";
import * as eventsTargets from "aws-cdk-lib/aws-events-targets";
import * as guardduty from "aws-cdk-lib/aws-guardduty";
import * as iam from "aws-cdk-lib/aws-iam";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as sns from "aws-cdk-lib/aws-sns";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

export interface AuditProps {
  readonly alertsTopic: sns.ITopic;
}

/**
 * Audit and cost alerts: a multi-region CloudTrail trail of management events
 * to an S3 bucket, GuardDuty, an IAM Access Analyzer for external access, and a
 * monthly cost budget. Budget alerts and high-severity GuardDuty findings go to
 * the alerts topic of Alarms, whose policy already allows them. The trail
 * bucket is not force-deleted: stop the trail and empty it before deleting the
 * stack.
 */
export class Audit extends Component {
  public readonly trail: cloudtrail.CfnTrail;
  public readonly trailBucket: s3.Bucket;

  constructor(scope: Construct, config: Config, props: AuditProps) {
    super(scope, "Audit", config);

    // Imported, so the targets below do not add statements to the topic policy
    // of Alarms, which already allows EventBridge.
    const alertsTopic = sns.Topic.fromTopicArn(this, "AlertsTopic", props.alertsTopic.topicArn);

    // ----------
    // CloudTrail
    // ----------
    const trailName = this.resourceName("audit-trail");
    const trailArn = `arn:${this.partition}:cloudtrail:${this.region}:${this.account}:trail/${trailName}`;

    const trailBucketName = this.resourceName("audit-trail-bucket");
    this.trailBucket = new s3.Bucket(this, "TrailBucket", {
      bucketName: trailBucketName,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      encryption: s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      lifecycleRules: [{ id: "expire-trail-logs", expiration: cdk.Duration.days(config.trailRetentionDays) }],
    });
    this.nameTag(this.trailBucket, trailBucketName);
    this.trailBucket.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: "AllowCloudTrailAclCheck",
        principals: [new iam.ServicePrincipal("cloudtrail.amazonaws.com")],
        actions: ["s3:GetBucketAcl"],
        resources: [this.trailBucket.bucketArn],
        conditions: { StringEquals: { "aws:SourceArn": trailArn } },
      }),
    );
    this.trailBucket.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: "AllowCloudTrailWrite",
        principals: [new iam.ServicePrincipal("cloudtrail.amazonaws.com")],
        actions: ["s3:PutObject"],
        resources: [this.trailBucket.arnForObjects(`AWSLogs/${this.account}/*`)],
        conditions: { StringEquals: { "aws:SourceArn": trailArn } },
      }),
    );

    this.trail = new cloudtrail.CfnTrail(this, "Trail", {
      trailName,
      s3BucketName: this.trailBucket.bucketName,
      isLogging: true,
      isMultiRegionTrail: true,
      includeGlobalServiceEvents: true,
      enableLogFileValidation: true,
    });
    this.nameTag(this.trail, trailName);
    // CloudTrail checks it can write to the bucket when the trail is created.
    this.trail.node.addDependency(this.trailBucket.policy!);

    // ---------
    // GuardDuty
    // ---------
    // A region allows only one detector: disable it if the region has one.
    if (config.guardDutyEnabled) {
      const detector = new guardduty.CfnDetector(this, "GuardDutyDetector", {
        enable: true,
        findingPublishingFrequency: "FIFTEEN_MINUTES",
        features: [
          { name: "S3_DATA_EVENTS", status: "ENABLED" },
          { name: "RDS_LOGIN_EVENTS", status: "ENABLED" },
          { name: "EBS_MALWARE_PROTECTION", status: "DISABLED" },
          { name: "EKS_AUDIT_LOGS", status: "DISABLED" },
          { name: "LAMBDA_NETWORK_LOGS", status: "DISABLED" },
          { name: "RUNTIME_MONITORING", status: "DISABLED" },
        ],
      });
      this.nameTag(detector, this.resourceName("audit-guardduty"));

      const rule = new events.Rule(this, "GuardDutyFindingsRule", {
        ruleName: this.resourceName("audit-guardduty-findings"),
        description: "Sends GuardDuty findings of high or critical severity (7 or more) to the alerts topic",
        eventPattern: {
          source: ["aws.guardduty"],
          detailType: ["GuardDuty Finding"],
          detail: { severity: events.Match.greaterThanOrEqual(7) },
        },
        targets: [new eventsTargets.SnsTopic(alertsTopic)],
      });
      cdk.Annotations.of(rule).acknowledgeWarning(
        "@aws-cdk/aws-events:ruleUnresolvedEnvironment",
        "The topic is in the same account and region",
      );
    }

    // ---------------
    // Access Analyzer
    // ---------------
    // A region allows only one account analyzer: disable it if it has one.
    if (config.accessAnalyzerEnabled) {
      const analyzerName = this.resourceName("audit-access-analyzer");
      const analyzer = new accessanalyzer.CfnAnalyzer(this, "AccessAnalyzer", {
        analyzerName,
        type: "ACCOUNT",
      });
      this.nameTag(analyzer, analyzerName);
    }

    // ------
    // Budget
    // ------
    const notifyAlerts = (
      notificationType: string,
      threshold: number,
    ): budgets.CfnBudget.NotificationWithSubscribersProperty => ({
      notification: { notificationType, comparisonOperator: "GREATER_THAN", threshold, thresholdType: "PERCENTAGE" },
      subscribers: [{ subscriptionType: "SNS", address: alertsTopic.topicArn }],
    });
    new budgets.CfnBudget(this, "MonthlyBudget", {
      budget: {
        budgetName: this.resourceName("audit-monthly-budget"),
        budgetType: "COST",
        timeUnit: "MONTHLY",
        budgetLimit: { amount: config.monthlyBudgetUsd, unit: "USD" },
      },
      notificationsWithSubscribers: [notifyAlerts("ACTUAL", 80), notifyAlerts("FORECASTED", 100)],
    });

    // Read by destroy-all.sh, which stops the trail and empties its bucket.
    this.output("TrailName", this.trail.ref, "The name of the CloudTrail trail");
    this.output("TrailBucketName", this.trailBucket.bucketName, "The name of the CloudTrail bucket");
  }
}
