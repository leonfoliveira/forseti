import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as iam from "aws-cdk-lib/aws-iam";
import * as logs from "aws-cdk-lib/aws-logs";
import * as rum from "aws-cdk-lib/aws-rum";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";
import { Component } from "../shared/base";
import type { Config } from "../shared/config";

/**
 * The telemetry: the configuration and IAM policy of the AWS Distro for
 * OpenTelemetry (ADOT) collector sidecars that send traces to X-Ray and logs
 * and metrics to CloudWatch, and the CloudWatch RUM app monitor of the webapp.
 */
export class Telemetry extends Component {
  public readonly otelLogsLogGroup: logs.LogGroup;
  public readonly otelMetricsLogGroup: logs.LogGroup;
  public readonly adotConfigParameter: ssm.StringParameter;
  public readonly adotPolicy: iam.ManagedPolicy;
  public readonly rumIdentityPool: cognito.CfnIdentityPool;
  public readonly rumAppMonitor: rum.CfnAppMonitor;

  constructor(scope: Construct, config: Config) {
    super(scope, "Telemetry", config);

    // ------------------------------------------------------------
    // CloudWatch log groups written by the ADOT collector sidecars
    // ------------------------------------------------------------
    this.otelLogsLogGroup = this.logGroup("OtelLogsLogGroup", `/otel/${this.resourceName("telemetry")}/logs`);
    this.otelMetricsLogGroup = this.logGroup(
      "OtelMetricsLogGroup",
      `/otel/${this.resourceName("telemetry")}/metrics`,
    );

    // ----------------------------
    // ADOT collector configuration
    // ----------------------------
    const adotConfigName = this.resourceName("telemetry-adot-config");
    this.adotConfigParameter = new ssm.StringParameter(this, "AdotConfigParameter", {
      parameterName: adotConfigName,
      tier: ssm.ParameterTier.STANDARD,
      stringValue: `extensions:
  health_check:
    endpoint: 0.0.0.0:13133

receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
      http:
        endpoint: 0.0.0.0:4318

processors:
  resourcedetection:
    detectors: [env, ecs]
    timeout: 5s
    override: false
  # CloudWatch metric dimensions only come from data point attributes.
  transform/cloudwatch:
    error_mode: ignore
    metric_statements:
      - context: datapoint
        statements:
          - set(attributes["service_name"], resource.attributes["service.name"])
          - set(attributes["environment"], resource.attributes["deployment.environment.name"])
  batch:

exporters:
  awsxray:
    region: ${this.region}
  awsemf:
    region: ${this.region}
    namespace: Forseti
    log_group_name: ${this.otelMetricsLogGroup.logGroupName}
    log_stream_name: otel-metrics
    dimension_rollup_option: NoDimensionRollup
  awscloudwatchlogs:
    region: ${this.region}
    log_group_name: ${this.otelLogsLogGroup.logGroupName}
    log_stream_name: otel-logs

service:
  extensions: [health_check]
  pipelines:
    traces:
      receivers: [otlp]
      processors: [resourcedetection, batch]
      exporters: [awsxray]
    metrics:
      receivers: [otlp]
      processors: [transform/cloudwatch, batch]
      exporters: [awsemf]
    logs:
      receivers: [otlp]
      processors: [resourcedetection, batch]
      exporters: [awscloudwatchlogs]
`,
    });
    this.nameTag(this.adotConfigParameter, adotConfigName);

    this.adotPolicy = new iam.ManagedPolicy(this, "AdotPolicy", {
      managedPolicyName: this.resourceName("telemetry-adot-policy"),
      description: "Lets the ADOT collector sidecars write traces to X-Ray and logs and metrics to CloudWatch",
      statements: [
        new iam.PolicyStatement({
          actions: ["logs:CreateLogStream", "logs:PutLogEvents", "logs:DescribeLogStreams"],
          resources: [
            this.otelLogsLogGroup.logGroupArn,
            this.otelMetricsLogGroup.logGroupArn,
            `arn:${this.partition}:logs:${this.region}:${this.account}:log-group:${this.otelLogsLogGroup.logGroupName}:*`,
            `arn:${this.partition}:logs:${this.region}:${this.account}:log-group:${this.otelMetricsLogGroup.logGroupName}:*`,
          ],
        }),
        new iam.PolicyStatement({
          actions: ["xray:PutTraceSegments", "xray:PutTelemetryRecords"],
          resources: ["*"],
        }),
      ],
    });

    // --------------
    // CloudWatch RUM
    // --------------
    const rumIdentityPoolName = this.resourceName("telemetry-rum-identity-pool");
    this.rumIdentityPool = new cognito.CfnIdentityPool(this, "RumIdentityPool", {
      identityPoolName: rumIdentityPoolName,
      allowUnauthenticatedIdentities: true,
      allowClassicFlow: false,
      identityPoolTags: [{ key: "Name", value: rumIdentityPoolName }],
    });

    const rumAppMonitorName = this.resourceName("telemetry-rum-app-monitor");
    const rumGuestRoleName = this.resourceName("telemetry-rum-guest-role");
    const rumGuestRole = new iam.Role(this, "RumGuestRole", {
      roleName: rumGuestRoleName,
      assumedBy: new iam.FederatedPrincipal(
        "cognito-identity.amazonaws.com",
        {
          StringEquals: { "cognito-identity.amazonaws.com:aud": this.rumIdentityPool.ref },
          "ForAnyValue:StringLike": { "cognito-identity.amazonaws.com:amr": "unauthenticated" },
        },
        "sts:AssumeRoleWithWebIdentity",
      ),
      inlinePolicies: {
        [this.resourceName("telemetry-rum-guest-policy")]: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              actions: ["rum:PutRumEvents"],
              resources: [
                `arn:${this.partition}:rum:${this.region}:${this.account}:appmonitor/${rumAppMonitorName}`,
              ],
            }),
          ],
        }),
      },
    });
    this.nameTag(rumGuestRole, rumGuestRoleName);

    new cognito.CfnIdentityPoolRoleAttachment(this, "RumIdentityPoolRoles", {
      identityPoolId: this.rumIdentityPool.ref,
      roles: { unauthenticated: rumGuestRole.roleArn },
    });

    this.rumAppMonitor = new rum.CfnAppMonitor(this, "RumAppMonitor", {
      name: rumAppMonitorName,
      domain: `*.${config.domainName}`,
      cwLogEnabled: false,
      appMonitorConfiguration: {
        allowCookies: true,
        enableXRay: true,
        sessionSampleRate: 1,
        telemetries: ["errors", "performance", "http"],
        identityPoolId: this.rumIdentityPool.ref,
        guestRoleArn: rumGuestRole.roleArn,
      },
    });
    this.nameTag(this.rumAppMonitor, rumAppMonitorName);

    // Read by the deploy workflow, which builds the webapp with them.
    this.output("RumAppMonitorId", this.rumAppMonitor.attrId, "The ID of the webapp CloudWatch RUM app monitor");
    this.output(
      "RumIdentityPoolId",
      this.rumIdentityPool.ref,
      "The ID of the Cognito identity pool the webapp uses to send RUM events",
    );
  }

  private logGroup(id: string, name: string): logs.LogGroup {
    const logGroup = new logs.LogGroup(this, id, {
      logGroupName: name,
      retention: logs.RetentionDays.ONE_WEEK,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    this.nameTag(logGroup, name);
    return logGroup;
  }
}
