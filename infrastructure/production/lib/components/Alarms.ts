import * as cdk from "aws-cdk-lib";
import type * as autoscaling from "aws-cdk-lib/aws-autoscaling";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cwActions from "aws-cdk-lib/aws-cloudwatch-actions";
import type * as ec2 from "aws-cdk-lib/aws-ec2";
import type * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as lambda from "aws-cdk-lib/aws-lambda";
import type * as rds from "aws-cdk-lib/aws-rds";
import * as sns from "aws-cdk-lib/aws-sns";
import * as subscriptions from "aws-cdk-lib/aws-sns-subscriptions";
import type * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";
import { HOST_METRICS_NAMESPACE } from "./Telemetry";

const ONE_MINUTE = cdk.Duration.minutes(1);
const FIVE_MINUTES = cdk.Duration.minutes(5);

export interface AlarmsProps {
  readonly coreLoadBalancer: elbv2.ApplicationLoadBalancer;
  readonly coreTargetGroup: elbv2.ApplicationTargetGroup;
  readonly coreService: ecs.BaseService;
  readonly coreAutoScalingGroup: autoscaling.IAutoScalingGroup;
  readonly autojudgeAutoScalingGroup: autoscaling.IAutoScalingGroup;
  readonly submissionQueue: sqs.IQueue;
  readonly submissionFailedQueue: sqs.IQueue;
  readonly submissionDlq: sqs.IQueue;
  readonly submissionJudgedDlq: sqs.IQueue;
  readonly autoFreezeDlq: sqs.IQueue;
  readonly coreDb: rds.IDatabaseInstance;
  /** The replication group ID of the core cache; its only node is <id>-001. */
  readonly coreCacheReplicationGroupId: string;
  readonly natInstance: ec2.CfnInstance;
  readonly cleanupUncommittedAttachmentsFunction: lambda.IFunction;
  readonly exportContestFunction: lambda.IFunction;
}

interface AlarmProps {
  readonly component: string;
  readonly description: string;
  readonly metric: cloudwatch.IMetric;
  readonly comparisonOperator: cloudwatch.ComparisonOperator;
  readonly threshold: number;
  readonly evaluationPeriods: number;
  readonly datapointsToAlarm?: number;
  readonly treatMissingData?: cloudwatch.TreatMissingData;
}

/**
 * The alerts SNS topic (also used by Audit for budget alerts and GuardDuty
 * findings) and the CloudWatch alarms of Core (ALB and ECS), Autojudge
 * (submission-queue), the Core and Autojudge hosts (CloudWatch agent), the SQS
 * dead-letter queues, the database, the cache, the
 * NAT instance, and the functions. Every alarm notifies the topic when it goes
 * into ALARM and back to OK. pause.sh disables their actions while production
 * is paused. The CloudFront and WAF metrics are only in us-east-1, so they have
 * no alarms.
 */
export class Alarms extends Component {
  public readonly alertsTopic: sns.Topic;

  constructor(scope: Construct, config: Config, props: AlarmsProps) {
    super(scope, "Alarms", config);

    // ------
    // Alerts
    // ------
    const topicName = this.resourceName("alarms-topic");
    this.alertsTopic = new sns.Topic(this, "AlertsTopic", { topicName });
    this.nameTag(this.alertsTopic, topicName);
    for (const [sid, service] of [
      ["AllowBudgets", "budgets.amazonaws.com"],
      ["AllowEventBridge", "events.amazonaws.com"],
    ]) {
      this.alertsTopic.addToResourcePolicy(
        new iam.PolicyStatement({
          sid,
          principals: [new iam.ServicePrincipal(service)],
          actions: ["sns:Publish"],
          resources: [this.alertsTopic.topicArn],
          conditions: { StringEquals: { "aws:SourceAccount": this.account } },
        }),
      );
    }
    if (config.alertEmail !== "") {
      // The address must confirm the subscription from the email AWS sends.
      this.alertsTopic.addSubscription(new subscriptions.EmailSubscription(config.alertEmail));
    }

    // ----
    // Core
    // ----
    const { coreLoadBalancer: loadBalancer, coreTargetGroup: targetGroup } = props;
    // targetGroup.metrics derives the load balancer name by splitting a listener
    // ARN, which CloudFormation rejects over Fn::GetStackOutput: use the
    // load balancer's own LoadBalancerFullName attribute instead.
    const targetMetric = (metricName: string, options: cloudwatch.MetricOptions) =>
      new cloudwatch.Metric({
        namespace: "AWS/ApplicationELB",
        metricName,
        dimensionsMap: {
          LoadBalancer: loadBalancer.loadBalancerFullName,
          TargetGroup: targetGroup.targetGroupFullName,
        },
        ...options,
      });

    this.alarm("CoreUnhealthyAlarm", {
      component: "core-unhealthy-alarm",
      description: "No healthy Core target behind the ALB for 3 minutes; the API is down",
      metric: targetMetric("HealthyHostCount", { statistic: cloudwatch.Stats.MINIMUM, period: ONE_MINUTE }),
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      threshold: 1,
      evaluationPeriods: 3,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
    });

    this.alarm("Core5xxAlarm", {
      component: "core-5xx-alarm",
      description: `More than ${config.core5xxThreshold} 5XX responses from Core or the ALB in 5 minutes`,
      metric: new cloudwatch.MathExpression({
        label: "5XX responses",
        expression: "FILL(target, 0) + FILL(elb, 0)",
        period: FIVE_MINUTES,
        usingMetrics: {
          target: targetMetric(elbv2.HttpCodeTarget.TARGET_5XX_COUNT, {
            statistic: cloudwatch.Stats.SUM,
            period: FIVE_MINUTES,
          }),
          elb: loadBalancer.metrics.httpCodeElb(elbv2.HttpCodeElb.ELB_5XX_COUNT, {
            statistic: cloudwatch.Stats.SUM,
            period: FIVE_MINUTES,
          }),
        },
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: config.core5xxThreshold,
      evaluationPeriods: 1,
    });

    this.alarm("CoreLatencyAlarm", {
      component: "core-latency-alarm",
      description: `The p95 Core response time exceeded ${config.coreLatencyThresholdSeconds}s in 2 of the last 3 periods of 5 minutes`,
      metric: targetMetric("TargetResponseTime", { statistic: cloudwatch.Stats.p(95), period: FIVE_MINUTES }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: config.coreLatencyThresholdSeconds,
      evaluationPeriods: 3,
      datapointsToAlarm: 2,
    });

    this.alarm("CoreCpuAlarm", {
      component: "core-cpu-alarm",
      description:
        "The average CPU of the Core service stayed above 85% for 15 minutes, beyond what auto scaling absorbs",
      metric: props.coreService.metricCpuUtilization({ statistic: cloudwatch.Stats.AVERAGE, period: FIVE_MINUTES }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 85,
      evaluationPeriods: 3,
    });

    this.alarm("CoreMemoryAlarm", {
      component: "core-memory-alarm",
      description: "The maximum memory of the Core service stayed above 90% of the task memory for 15 minutes",
      metric: props.coreService.metricMemoryUtilization({
        statistic: cloudwatch.Stats.MAXIMUM,
        period: FIVE_MINUTES,
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 90,
      evaluationPeriods: 3,
    });

    // ---------
    // Autojudge
    // ---------
    this.alarm("AutojudgeStalledAlarm", {
      component: "autojudge-stalled-alarm",
      description: `A submission waited more than ${config.submissionAgeThresholdSeconds}s in submission-queue; Autojudge is down or cannot keep up`,
      metric: props.submissionQueue.metricApproximateAgeOfOldestMessage({
        statistic: cloudwatch.Stats.MAXIMUM,
        period: ONE_MINUTE,
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: config.submissionAgeThresholdSeconds,
      evaluationPeriods: 3,
    });

    this.alarm("AutojudgeFailedSubmissionsAlarm", {
      component: "autojudge-failed-submissions-alarm",
      description: "Autojudge failed to judge a submission three times and it reached submission-failed-queue",
      metric: props.submissionFailedQueue.metricNumberOfMessagesReceived({
        statistic: cloudwatch.Stats.SUM,
        period: FIVE_MINUTES,
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 0,
      evaluationPeriods: 1,
    });

    // ---------------------------------------------------
    // Core and Autojudge hosts, from the CloudWatch agent
    // ---------------------------------------------------
    // Autojudge runs the sandboxes outside its ECS task, so only the host
    // metrics account for them.
    const hostGroups: [string, string, autoscaling.IAutoScalingGroup][] = [
      ["Core", "core", props.coreAutoScalingGroup],
      ["Autojudge", "autojudge", props.autojudgeAutoScalingGroup],
    ];
    for (const [id, component, group] of hostGroups) {
      const hostMetric = (metricName: string, statistic: string) =>
        new cloudwatch.Metric({
          namespace: HOST_METRICS_NAMESPACE,
          metricName,
          dimensionsMap: { AutoScalingGroupName: group.autoScalingGroupName },
          statistic,
          period: FIVE_MINUTES,
        });

      this.alarm(`${id}HostCpuAlarm`, {
        component: `${component}-host-cpu-alarm`,
        description: `The average CPU of the ${id} hosts stayed above 85% for 15 minutes`,
        metric: hostMetric("cpu_usage_active", cloudwatch.Stats.AVERAGE),
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        threshold: 85,
        evaluationPeriods: 3,
      });

      this.alarm(`${id}HostMemoryAlarm`, {
        component: `${component}-host-memory-alarm`,
        description: `A ${id} host used more than 90% of its memory for 15 minutes`,
        metric: hostMetric("mem_used_percent", cloudwatch.Stats.MAXIMUM),
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        threshold: 90,
        evaluationPeriods: 3,
      });

      this.alarm(`${id}HostDiskAlarm`, {
        component: `${component}-host-disk-alarm`,
        description: `A ${id} host used more than 80% of its root volume`,
        metric: hostMetric("disk_used_percent", cloudwatch.Stats.MAXIMUM),
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        threshold: 80,
        evaluationPeriods: 1,
      });
    }

    // ------------------
    // Dead-letter queues
    // ------------------
    const deadLetterQueues: [string, string, sqs.IQueue, string][] = [
      [
        "SubmissionDlqAlarm",
        "submission-dlq-alarm",
        props.submissionDlq,
        "submission-dlq has messages; Core could not mark failed submissions, which stay pending",
      ],
      [
        "SubmissionJudgedDlqAlarm",
        "submission-judged-dlq-alarm",
        props.submissionJudgedDlq,
        "submission-judged-dlq has messages; Core could not record judged submissions, which stay pending",
      ],
      [
        "AutoFreezeDlqAlarm",
        "auto-freeze-dlq-alarm",
        props.autoFreezeDlq,
        "auto-freeze-dlq has messages; Core could not freeze a contest leaderboard at its scheduled time",
      ],
    ];
    for (const [id, component, queue, description] of deadLetterQueues) {
      this.alarm(id, {
        component,
        description,
        metric: queue.metricApproximateNumberOfMessagesVisible({
          statistic: cloudwatch.Stats.MAXIMUM,
          period: FIVE_MINUTES,
        }),
        comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
        threshold: 0,
        evaluationPeriods: 1,
      });
    }

    // --------
    // Database
    // --------
    this.alarm("CoreDBCpuAlarm", {
      component: "core-db-cpu-alarm",
      description: "The CPU of the core database stayed above 80% for 15 minutes",
      metric: props.coreDb.metricCPUUtilization({ statistic: cloudwatch.Stats.AVERAGE, period: FIVE_MINUTES }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 80,
      evaluationPeriods: 3,
    });

    this.alarm("CoreDBStorageAlarm", {
      component: "core-db-storage-alarm",
      description:
        "The free storage of the core database is under coreDbFreeStorageThresholdBytes; increase its allocated storage",
      metric: props.coreDb.metricFreeStorageSpace({ statistic: cloudwatch.Stats.MINIMUM, period: FIVE_MINUTES }),
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      threshold: config.coreDbFreeStorageThresholdBytes,
      evaluationPeriods: 1,
    });

    this.alarm("CoreDBMemoryAlarm", {
      component: "core-db-memory-alarm",
      description: "The freeable memory of the core database stayed under 100 MiB for 15 minutes; it is about to swap",
      metric: props.coreDb.metricFreeableMemory({ statistic: cloudwatch.Stats.MINIMUM, period: FIVE_MINUTES }),
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_THRESHOLD,
      threshold: 100 * 1024 * 1024,
      evaluationPeriods: 3,
    });

    // -----
    // Cache
    // -----
    const cacheMetric = (metricName: string, statistic: string) =>
      new cloudwatch.Metric({
        namespace: "AWS/ElastiCache",
        metricName,
        dimensionsMap: { CacheClusterId: `${props.coreCacheReplicationGroupId}-001` },
        statistic,
        period: FIVE_MINUTES,
      });

    this.alarm("CoreCacheCpuAlarm", {
      component: "core-cache-cpu-alarm",
      description: "The Redis engine CPU of the core cache stayed above 80% for 15 minutes",
      metric: cacheMetric("EngineCPUUtilization", cloudwatch.Stats.AVERAGE),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 80,
      evaluationPeriods: 3,
    });

    this.alarm("CoreCacheMemoryAlarm", {
      component: "core-cache-memory-alarm",
      description: "The core cache used more than 90% of its memory for 15 minutes; it is evicting keys",
      metric: cacheMetric("DatabaseMemoryUsagePercentage", cloudwatch.Stats.MAXIMUM),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 90,
      evaluationPeriods: 3,
    });

    // -------
    // Network
    // -------
    this.alarm("NatStatusCheckAlarm", {
      component: "nat-status-check-alarm",
      description:
        "The NAT instance failed its EC2 status checks for 3 minutes; the private subnets have no internet access",
      metric: new cloudwatch.Metric({
        namespace: "AWS/EC2",
        metricName: "StatusCheckFailed",
        dimensionsMap: { InstanceId: props.natInstance.ref },
        statistic: cloudwatch.Stats.MAXIMUM,
        period: ONE_MINUTE,
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_OR_EQUAL_TO_THRESHOLD,
      threshold: 1,
      evaluationPeriods: 3,
    });

    // ---------
    // Functions
    // ---------
    this.alarm("CleanupUncommittedAttachmentsErrorsAlarm", {
      component: "cleanup-uncommitted-attachments-errors-alarm",
      description: "A run of cleanupUncommittedAttachments failed or timed out; see its log group",
      metric: props.cleanupUncommittedAttachmentsFunction.metricErrors({
        statistic: cloudwatch.Stats.SUM,
        period: FIVE_MINUTES,
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 0,
      evaluationPeriods: 1,
    });

    this.alarm("ExportContestErrorsAlarm", {
      component: "export-contest-errors-alarm",
      description: "A run of exportContest failed or timed out, leaving no export; see its log group",
      metric: props.exportContestFunction.metricErrors({ statistic: cloudwatch.Stats.SUM, period: FIVE_MINUTES }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 0,
      evaluationPeriods: 1,
    });
  }

  /** An alarm that notifies the alerts topic when it goes into ALARM and back to OK. */
  private alarm(id: string, props: AlarmProps): cloudwatch.Alarm {
    const alarm = new cloudwatch.Alarm(this, id, {
      alarmName: this.resourceName(props.component),
      alarmDescription: props.description,
      metric: props.metric,
      comparisonOperator: props.comparisonOperator,
      threshold: props.threshold,
      evaluationPeriods: props.evaluationPeriods,
      datapointsToAlarm: props.datapointsToAlarm,
      treatMissingData: props.treatMissingData ?? cloudwatch.TreatMissingData.NOT_BREACHING,
    });
    const action = new cwActions.SnsAction(this.alertsTopic);
    alarm.addAlarmAction(action);
    alarm.addOkAction(action);
    return alarm;
  }
}
