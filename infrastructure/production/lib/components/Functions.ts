import * as cdk from "aws-cdk-lib";
import type * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecrAssets from "aws-cdk-lib/aws-ecr-assets";
import * as iam from "aws-cdk-lib/aws-iam";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as logs from "aws-cdk-lib/aws-logs";
import type * as rds from "aws-cdk-lib/aws-rds";
import type * as s3 from "aws-cdk-lib/aws-s3";
import * as scheduler from "aws-cdk-lib/aws-scheduler";
import * as schedulerTargets from "aws-cdk-lib/aws-scheduler-targets";
import type * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";
import { FUNCTIONS_DIRECTORY } from "../shared/images";

export interface FunctionsProps {
  readonly vpc: ec2.IVpc;
  readonly functionsSecurityGroup: ec2.ISecurityGroup;
  readonly coreDb: rds.IDatabaseInstance;
  readonly coreDbName: string;
  readonly coreDbUsername: string;
  readonly coreDbPassword: secretsmanager.ISecret;
  readonly coreBucket: s3.IBucket;
}

interface FunctionProps {
  /** The handler's folder in applications/functions, e.g. exportContest. */
  readonly handler: string;
  /** The kebab-case name, e.g. export-contest: the function is <identifier>-<name>. */
  readonly name: string;
  readonly description: string;
  readonly memorySize: number;
  /** What the function needs besides the database password. */
  readonly statements: iam.PolicyStatement[];
}

/**
 * The Lambda functions of applications/functions. Every function runs from the
 * same container image (applications/functions) with its
 * own handler, in the private subnets with the functions security group, which
 * reaches the core database and AWS APIs. EventBridge Scheduler invokes the
 * scheduled functions asynchronously; manual functions (exportContest) have no
 * schedule and are invoked by hand.
 *
 * To add a function, call `this.function` with only what it needs, add a
 * schedule if it is scheduled, and add its alarm to Alarms.
 */
export class Functions extends Component {
  public readonly scheduleGroup: scheduler.ScheduleGroup;
  public readonly cleanupUncommittedAttachmentsFunction: lambda.DockerImageFunction;
  public readonly exportContestFunction: lambda.DockerImageFunction;

  private readonly props: FunctionsProps;
  private readonly securityGroup: ec2.ISecurityGroup;
  private readonly basePolicy: iam.ManagedPolicy;

  constructor(scope: Construct, config: Config, props: FunctionsProps) {
    super(scope, "Functions", config);
    this.props = props;

    this.securityGroup = this.importSecurityGroup("FunctionsSecurityGroup", props.functionsSecurityGroup);

    // ------------------------
    // Shared by every function
    // ------------------------
    this.basePolicy = new iam.ManagedPolicy(this, "FunctionsBasePolicy", {
      managedPolicyName: this.resourceName("functions-base-policy"),
      description: "Logs and VPC network interfaces of the scheduled Lambda functions",
      statements: [
        new iam.PolicyStatement({
          actions: ["logs:CreateLogStream", "logs:PutLogEvents"],
          resources: [
            `arn:${this.partition}:logs:${this.region}:${this.account}:log-group:/aws/lambda/${this.identifier}-*:*`,
          ],
        }),
        new iam.PolicyStatement({
          actions: [
            "ec2:CreateNetworkInterface",
            "ec2:DescribeNetworkInterfaces",
            "ec2:DescribeSubnets",
            "ec2:DeleteNetworkInterface",
            "ec2:AssignPrivateIpAddresses",
            "ec2:UnassignPrivateIpAddresses",
          ],
          resources: ["*"],
        }),
      ],
    });

    const scheduleGroupName = this.resourceName("functions");
    this.scheduleGroup = new scheduler.ScheduleGroup(this, "FunctionsScheduleGroup", {
      scheduleGroupName,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.nameTag(this.scheduleGroup, scheduleGroupName);

    const schedulerRoleName = this.resourceName("functions-scheduler-role");
    // The schedules grant it the invocation of their own function.
    const schedulerRole = new iam.Role(this, "FunctionsSchedulerRole", {
      roleName: schedulerRoleName,
      assumedBy: new iam.ServicePrincipal("scheduler.amazonaws.com", {
        conditions: { StringEquals: { "aws:SourceAccount": this.account } },
      }),
    });
    this.nameTag(schedulerRole, schedulerRoleName);

    // -----------------------------
    // cleanupUncommittedAttachments
    // -----------------------------
    this.cleanupUncommittedAttachmentsFunction = this.function({
      handler: "cleanupUncommittedAttachments",
      name: "cleanup-uncommitted-attachments",
      description: "Deletes the objects of attachments never committed within an hour",
      memorySize: 256,
      statements: [
        new iam.PolicyStatement({
          actions: ["s3:GetObject", "s3:DeleteObject"],
          resources: [props.coreBucket.arnForObjects("attachments/*")],
        }),
        new iam.PolicyStatement({
          actions: ["s3:ListBucket"],
          resources: [props.coreBucket.bucketArn],
          conditions: { StringLike: { "s3:prefix": "attachments/*" } },
        }),
      ],
    });

    const cleanupScheduleName = this.resourceName("cleanup-uncommitted-attachments");
    new scheduler.Schedule(this, "CleanupUncommittedAttachmentsSchedule", {
      scheduleName: cleanupScheduleName,
      scheduleGroup: this.scheduleGroup,
      // 00:00 UTC plus the cleanup age (UNCOMMITTED_ATTACHMENT_MAX_AGE_MS), so a
      // day's last uploads are not kept a day more.
      description: "Runs cleanupUncommittedAttachments every day at 02:00 UTC",
      schedule: scheduler.ScheduleExpression.expression("cron(0 2 * * ? *)", cdk.TimeZone.ETC_UTC),
      timeWindow: scheduler.TimeWindow.off(),
      enabled: true,
      target: new schedulerTargets.LambdaInvoke(this.cleanupUncommittedAttachmentsFunction, {
        role: schedulerRole,
        input: scheduler.ScheduleTargetInput.fromText("{}"),
        retryAttempts: 3,
        maxEventAge: cdk.Duration.hours(1),
      }),
    });

    // -------------------------------------
    // exportContest (manual, not scheduled)
    // -------------------------------------
    this.exportContestFunction = this.function({
      handler: "exportContest",
      name: "export-contest",
      description: "Exports a contest's rows and attachments to a zip under exports/ in the core bucket",
      // More memory also gives more CPU and network bandwidth to zip and upload.
      memorySize: 1024,
      statements: [
        new iam.PolicyStatement({
          actions: ["s3:GetObject"],
          resources: [props.coreBucket.arnForObjects("attachments/*")],
        }),
        // A missing object is a 404, not a 403, only with ListBucket.
        new iam.PolicyStatement({
          actions: ["s3:ListBucket"],
          resources: [props.coreBucket.bucketArn],
          conditions: { StringLike: { "s3:prefix": "attachments/*" } },
        }),
        new iam.PolicyStatement({
          actions: ["s3:PutObject", "s3:AbortMultipartUpload"],
          resources: [props.coreBucket.arnForObjects("exports/*")],
        }),
      ],
    });

    // Read by pause.sh and resume.sh, which disable and enable the schedules.
    this.output(
      "FunctionsScheduleGroupName",
      this.scheduleGroup.scheduleGroupName,
      "The name of the schedule group of the scheduled functions",
    );
  }

  /**
   * A function of the functions image, with its log group (kept 7 days) and a
   * role with the base policy, the database password, and `statements`. Async
   * invocations (schedules) are not retried by Lambda: the schedule retries.
   */
  private function(props: FunctionProps): lambda.DockerImageFunction {
    const name = this.resourceName(props.name);
    const id = props.handler.charAt(0).toUpperCase() + props.handler.slice(1);

    const logGroupName = `/aws/lambda/${name}`;
    const logGroup = new logs.LogGroup(this, `${id}LogGroup`, {
      logGroupName,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.nameTag(logGroup, logGroupName);

    const roleName = this.resourceName(`${props.name}-role`);
    const role = new iam.Role(this, `${id}Role`, {
      roleName,
      assumedBy: new iam.ServicePrincipal("lambda.amazonaws.com"),
      managedPolicies: [this.basePolicy],
      inlinePolicies: {
        [this.resourceName(`${props.name}-policy`)]: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              actions: ["secretsmanager:GetSecretValue"],
              resources: [this.props.coreDbPassword.secretArn],
            }),
            ...props.statements,
          ],
        }),
      },
    });
    this.nameTag(role, roleName);

    const fn = new lambda.DockerImageFunction(this, `${id}Function`, {
      functionName: name,
      description: props.description,
      // Every function builds the same image, which is built and pushed once.
      code: lambda.DockerImageCode.fromImageAsset(FUNCTIONS_DIRECTORY, {
        cmd: [`${props.handler}/index.handler`],
        platform: ecrAssets.Platform.LINUX_AMD64,
        displayName: "functions",
      }),
      architecture: lambda.Architecture.X86_64,
      memorySize: props.memorySize,
      timeout: cdk.Duration.minutes(15),
      role,
      vpc: this.props.vpc,
      vpcSubnets: { subnets: this.props.vpc.privateSubnets },
      securityGroups: [this.securityGroup],
      logGroup,
      loggingFormat: lambda.LoggingFormat.JSON,
      environment: {
        DB_HOST: this.props.coreDb.dbInstanceEndpointAddress,
        DB_PORT: this.props.coreDb.dbInstanceEndpointPort,
        DB_NAME: this.props.coreDbName,
        DB_USER: this.props.coreDbUsername,
        DB_PASSWORD_SECRET_ARN: this.props.coreDbPassword.secretArn,
        ATTACHMENT_BUCKET_NAME: this.props.coreBucket.bucketName,
      },
    });
    this.nameTag(fn, name);
    fn.configureAsyncInvoke({ retryAttempts: 0, maxEventAge: cdk.Duration.hours(1) });
    return fn;
  }
}
