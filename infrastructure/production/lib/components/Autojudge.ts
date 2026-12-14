import * as cdk from "aws-cdk-lib";
import * as appscaling from "aws-cdk-lib/aws-applicationautoscaling";
import * as cloudwatch from "aws-cdk-lib/aws-cloudwatch";
import * as cwActions from "aws-cdk-lib/aws-cloudwatch-actions";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as s3 from "aws-cdk-lib/aws-s3";
import type * as sqs from "aws-cdk-lib/aws-sqs";
import type * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";
import { addAdotSidecar, containerLogGroup, ecsAutoScalingRole, EcsHosts } from "../shared/ecs";
import { autojudgeImage } from "../shared/images";

/** The instance families that run with CPU credits, which Autojudge sets to unlimited. */
const BURSTABLE_FAMILIES = ["t2", "t3", "t3a"];

/** The upper bound of the scale-out steps, and of autojudgeMaxCount. */
const MAX_SCALE_OUT_STEP = 20;

export interface AutojudgeProps {
  readonly vpc: ec2.IVpc;
  readonly autojudgeSecurityGroup: ec2.ISecurityGroup;
  readonly coreBucket: s3.IBucket;
  readonly submissionQueue: sqs.IQueue;
  readonly submissionJudgedQueue: sqs.IQueue;
  readonly adotConfigParameter: ssm.IStringParameter;
  readonly adotPolicy: iam.IManagedPolicy;
  readonly cloudWatchAgentConfigParameter: ssm.IStringParameter;
  readonly cloudWatchAgentPolicy: iam.IManagedPolicy;
}

/**
 * Autojudge: ECS on an Auto Scaling group in the private subnets with the
 * Packer AMI, scaled on the submission queue.
 *
 * Each host runs one task, which judges one submission at a time and starts its
 * sandbox containers through the host's Docker socket. Tasks only run on hosts
 * with the configured AMI (a memberOf placement constraint), so a new AMI makes
 * the capacity provider launch new hosts and scale in the old, empty ones.
 *
 * AutojudgeMinCount is a stack parameter, not configuration: pause.sh sets it
 * to 0 (with the deployed template).
 */
export class Autojudge extends Component {
  public readonly hosts: EcsHosts;
  public readonly service: ecs.Ec2Service;

  constructor(scope: Construct, config: Config, props: AutojudgeProps) {
    super(scope, "Autojudge", config);

    const minCount = this.parameter("AutojudgeMinCount", {
      type: "Number",
      description:
        "The minimum number of Autojudge tasks and hosts, kept running with an empty queue. With 0, the first submission waits for a host to start",
      default: config.autojudgeMinCount,
      minValue: 0,
      maxValue: config.autojudgeMaxCount,
    }).valueAsNumber;

    // -----
    // Hosts
    // -----
    const clusterName = this.resourceName("autojudge-cluster");
    this.hosts = new EcsHosts(this, "Hosts", {
      component: "autojudge",
      vpc: props.vpc,
      securityGroup: this.importSecurityGroup("AutojudgeSecurityGroup", props.autojudgeSecurityGroup),
      machineImage: ec2.MachineImage.genericLinux({ [this.region]: config.autojudgeAmiId }),
      instanceType: config.autojudgeInstanceType,
      unlimitedCpuCredits: BURSTABLE_FAMILIES.includes(config.autojudgeInstanceType.split(".")[0]),
      minCapacity: minCount,
      maxCapacity: config.autojudgeMaxCount,
      cloudWatchAgentConfigParameter: props.cloudWatchAgentConfigParameter,
      cloudWatchAgentPolicy: props.cloudWatchAgentPolicy,
    });

    // ---------
    // IAM roles
    // ---------
    const executionRoleName = this.resourceName("autojudge-execution-role");
    // Image, log and parameter permissions are granted by the task definition.
    const executionRole = new iam.Role(this, "AutojudgeExecutionRole", {
      roleName: executionRoleName,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
    });
    this.nameTag(executionRole, executionRoleName);

    const taskRoleName = this.resourceName("autojudge-task-role");
    const taskRole = new iam.Role(this, "AutojudgeTaskRole", {
      roleName: taskRoleName,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
      managedPolicies: [props.adotPolicy],
      inlinePolicies: {
        [this.resourceName("autojudge-task-policy")]: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              actions: ["s3:GetObject", "s3:PutObject"],
              resources: [props.coreBucket.arnForObjects("*")],
            }),
            new iam.PolicyStatement({ actions: ["s3:ListBucket"], resources: [props.coreBucket.bucketArn] }),
            new iam.PolicyStatement({
              actions: ["sqs:SendMessage"],
              resources: [props.submissionJudgedQueue.queueArn],
            }),
            new iam.PolicyStatement({
              actions: ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes", "sqs:GetQueueUrl"],
              resources: [props.submissionQueue.queueArn],
            }),
            // Protects the task from scale-in while it judges.
            new iam.PolicyStatement({
              actions: ["ecs:UpdateTaskProtection", "ecs:GetTaskProtection"],
              resources: [`arn:${this.partition}:ecs:${this.region}:${this.account}:task/${clusterName}/*`],
            }),
          ],
        }),
      },
    });
    this.nameTag(taskRole, taskRoleName);

    // ---------------
    // Task definition
    // ---------------
    const logGroup = containerLogGroup(this, "autojudge");
    const taskDefinitionName = this.resourceName("autojudge-task");
    const taskDefinition = new ecs.TaskDefinition(this, "AutojudgeTaskDefinition", {
      family: taskDefinitionName,
      compatibility: ecs.Compatibility.EC2,
      networkMode: ecs.NetworkMode.BRIDGE,
      memoryMiB: String(config.autojudgeTaskMemory),
      taskRole,
      executionRole,
      volumes: [
        { name: "docker-sock", host: { sourcePath: "/var/run/docker.sock" } },
        { name: "tmp", host: { sourcePath: "/tmp" } },
      ],
    });
    this.nameTag(taskDefinition, taskDefinitionName);

    const adot = addAdotSidecar(taskDefinition, {
      image: config.adotImage,
      logGroup,
      configParameter: props.adotConfigParameter,
    });

    const autojudge = taskDefinition.addContainer("autojudge", {
      containerName: "autojudge",
      image: ecs.ContainerImage.fromDockerImageAsset(autojudgeImage(this)),
      // Lets the worker finish the submission it is judging.
      stopTimeout: cdk.Duration.seconds(120),
      logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: "autojudge" }),
      environment: {
        ENV: config.environment,
        VERSION: config.appVersion,
        WORKERS: "1",
        AWS_REGION: this.region,
        AWS_S3_BUCKET: props.coreBucket.bucketName,
        AWS_SQS_SUBMISSION_QUEUE: props.submissionQueue.queueUrl,
        AWS_SQS_SUBMISSION_JUDGED_QUEUE: props.submissionJudgedQueue.queueUrl,
        OTEL_SDK_DISABLED: "false",
        OTEL_SERVICE_NAME: "autojudge",
        OTEL_SERVICE_NAMESPACE: "forseti",
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://adot:4318",
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/protobuf",
        OTEL_TRACES_EXPORTER: "otlp",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_LOGS_EXPORTER: "otlp",
        PORT: "8081",
      },
      healthCheck: {
        command: ["CMD-SHELL", "curl -f http://localhost:8081/health || exit 1"],
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        retries: 3,
        startPeriod: cdk.Duration.seconds(10),
      },
    });
    autojudge.addMountPoints(
      { sourceVolume: "docker-sock", containerPath: "/var/run/docker.sock", readOnly: false },
      { sourceVolume: "tmp", containerPath: "/tmp", readOnly: false },
    );
    autojudge.addLink(adot);
    autojudge.addContainerDependencies({ container: adot, condition: ecs.ContainerDependencyCondition.HEALTHY });

    // -------
    // Service
    // -------
    const serviceName = this.resourceName("autojudge-ecs-service");
    this.service = new ecs.Ec2Service(this, "AutojudgeService", {
      serviceName,
      cluster: this.hosts.cluster,
      taskDefinition,
      desiredCount: minCount,
      capacityProviderStrategies: [{ capacityProvider: this.hosts.capacityProvider.capacityProviderName, weight: 1 }],
      placementConstraints: [
        ecs.PlacementConstraint.distinctInstances(),
        ecs.PlacementConstraint.memberOf(`attribute:ecs.ami-id == ${config.autojudgeAmiId}`),
      ],
      minHealthyPercent: 50,
      maxHealthyPercent: 200,
    });
    this.nameTag(this.service, serviceName);
    cdk.Annotations.of(this.service).acknowledgeWarning(
      "@aws-cdk/aws-ecs:shouldUseCircuitBreaker",
      "Rollbacks are handled by the deploy workflow",
    );
    // The capacity provider must be associated with the cluster first.
    this.hosts.addServiceDependency(this.service);

    // ------------------------------------------
    // Autojudge task scaling on submission-queue
    // ------------------------------------------
    // Tasks = ceil(submissions waiting or being judged / desired submissions by
    // instance), then back to AutojudgeMinCount after five idle minutes.
    const scalableTarget = new appscaling.ScalableTarget(this, "AutojudgeScalableTarget", {
      serviceNamespace: appscaling.ServiceNamespace.ECS,
      scalableDimension: "ecs:service:DesiredCount",
      resourceId: `service/${this.hosts.cluster.clusterName}/${this.service.serviceName}`,
      minCapacity: minCount,
      maxCapacity: config.autojudgeMaxCount,
      role: ecsAutoScalingRole(this),
    });

    const scaleOut = new appscaling.StepScalingAction(this, "AutojudgeScaleOutPolicy", {
      policyName: this.resourceName("autojudge-scale-out-policy"),
      scalingTarget: scalableTarget,
      adjustmentType: appscaling.AdjustmentType.EXACT_CAPACITY,
      metricAggregationType: appscaling.MetricAggregationType.MAXIMUM,
      cooldown: cdk.Duration.seconds(60),
    });
    // The alarm metric is the number of tasks needed; its threshold is 0.
    scaleOut.addAdjustment({ lowerBound: 0, upperBound: 2, adjustment: 1 });
    for (let tasks = 2; tasks < MAX_SCALE_OUT_STEP; tasks++) {
      scaleOut.addAdjustment({ lowerBound: tasks, upperBound: tasks + 1, adjustment: tasks });
    }
    scaleOut.addAdjustment({ lowerBound: MAX_SCALE_OUT_STEP, adjustment: MAX_SCALE_OUT_STEP });

    const scaleIn = new appscaling.StepScalingAction(this, "AutojudgeScaleInPolicy", {
      policyName: this.resourceName("autojudge-scale-in-policy"),
      scalingTarget: scalableTarget,
      adjustmentType: appscaling.AdjustmentType.EXACT_CAPACITY,
      metricAggregationType: appscaling.MetricAggregationType.MAXIMUM,
      cooldown: cdk.Duration.seconds(300),
    });
    scaleIn.addAdjustment({ upperBound: 0, adjustment: minCount });

    const queueMetric = (metric: cloudwatch.Metric) =>
      metric.with({ period: cdk.Duration.minutes(1), statistic: cloudwatch.Stats.MAXIMUM });
    const usingMetrics = {
      visible: queueMetric(props.submissionQueue.metricApproximateNumberOfMessagesVisible()),
      inflight: queueMetric(props.submissionQueue.metricApproximateNumberOfMessagesNotVisible()),
    };

    new cloudwatch.Alarm(this, "AutojudgeBacklogAlarm", {
      alarmName: this.resourceName("autojudge-backlog-alarm"),
      alarmDescription: `Sets the Autojudge tasks to ceil(submission-queue messages / ${config.autojudgeDesiredSubmissionsByInstance})`,
      metric: new cloudwatch.MathExpression({
        label: "Autojudge instances needed",
        expression: `CEIL((visible + inflight) / ${config.autojudgeDesiredSubmissionsByInstance})`,
        usingMetrics,
        period: cdk.Duration.minutes(1),
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.GREATER_THAN_THRESHOLD,
      threshold: 0,
      evaluationPeriods: 1,
      treatMissingData: cloudwatch.TreatMissingData.NOT_BREACHING,
    }).addAlarmAction(new cwActions.ApplicationScalingAction(scaleOut));

    new cloudwatch.Alarm(this, "AutojudgeIdleAlarm", {
      alarmName: this.resourceName("autojudge-idle-alarm"),
      alarmDescription:
        "Returns the Autojudge tasks to AutojudgeMinCount after five minutes with an empty submission-queue",
      metric: new cloudwatch.MathExpression({
        label: "Submissions in submission-queue",
        expression: "visible + inflight",
        usingMetrics,
        period: cdk.Duration.minutes(1),
      }),
      comparisonOperator: cloudwatch.ComparisonOperator.LESS_THAN_OR_EQUAL_TO_THRESHOLD,
      threshold: 0,
      evaluationPeriods: 5,
      treatMissingData: cloudwatch.TreatMissingData.BREACHING,
    }).addAlarmAction(new cwActions.ApplicationScalingAction(scaleIn));

    // Read by destroy-all.sh and pause.sh.
    this.output(
      "AutojudgeAutoScalingGroupName",
      this.hosts.autoScalingGroup.autoScalingGroupName,
      "The name of the Auto Scaling group of the Autojudge hosts",
    );
  }
}
