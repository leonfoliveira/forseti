import * as cdk from "aws-cdk-lib";
import type * as acm from "aws-cdk-lib/aws-certificatemanager";
import * as cloudfront from "aws-cdk-lib/aws-cloudfront";
import * as origins from "aws-cdk-lib/aws-cloudfront-origins";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as rds from "aws-cdk-lib/aws-rds";
import * as route53 from "aws-cdk-lib/aws-route53";
import * as targets from "aws-cdk-lib/aws-route53-targets";
import type * as s3 from "aws-cdk-lib/aws-s3";
import type * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import type * as sqs from "aws-cdk-lib/aws-sqs";
import type * as ssm from "aws-cdk-lib/aws-ssm";
import type * as wafv2 from "aws-cdk-lib/aws-wafv2";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";
import { addAdotSidecar, containerLogGroup, EcsHosts } from "../shared/ecs";
import { coreImage, coreMigrationImage } from "../shared/images";

export interface CoreProps {
  readonly vpc: ec2.IVpc;
  readonly coreLoadBalancerSecurityGroup: ec2.ISecurityGroup;
  readonly coreSecurityGroup: ec2.ISecurityGroup;
  readonly coreBucket: s3.IBucket;
  readonly coreDb: rds.IDatabaseInstance;
  readonly coreDbName: string;
  readonly coreDbUsername: string;
  readonly coreCacheEndpoint: string;
  readonly coreCachePort: string;
  readonly rootPassword: secretsmanager.ISecret;
  readonly rootPasswordName: string;
  readonly coreDbPassword: secretsmanager.ISecret;
  readonly coreCacheAuthToken: secretsmanager.ISecret;
  readonly coreOriginSecret: secretsmanager.ISecret;
  readonly submissionQueue: sqs.IQueue;
  readonly submissionFailedQueue: sqs.IQueue;
  readonly submissionJudgedQueue: sqs.IQueue;
  readonly autoFreezeQueue: sqs.IQueue;
  readonly adotConfigParameter: ssm.IStringParameter;
  readonly adotPolicy: iam.IManagedPolicy;
  readonly cloudWatchAgentConfigParameter: ssm.IStringParameter;
  readonly cloudWatchAgentPolicy: iam.IManagedPolicy;
  readonly coreWebAcl: wafv2.CfnWebACL;
  readonly certificate: acm.ICertificate;
}

/**
 * Core: ECS on an Auto Scaling group in the private subnets, behind an ALB and
 * CloudFront on api.<domain>. The ALB only accepts HTTP from CloudFront (see
 * Security) and only forwards requests with the X-Origin-Verify header the
 * distribution adds; /actuator paths are not served, except /actuator/health.
 *
 * CoreMinCount is a stack parameter, not configuration: pause.sh sets it to 0
 * (with the deployed template) to stop every Core task and host.
 */
export class Core extends Component {
  public readonly hosts: EcsHosts;
  public readonly service: ecs.Ec2Service;
  public readonly loadBalancer: elbv2.ApplicationLoadBalancer;
  public readonly targetGroup: elbv2.ApplicationTargetGroup;
  public readonly distribution: cloudfront.Distribution;

  constructor(scope: Construct, config: Config, props: CoreProps) {
    super(scope, "Core", config);

    const minCount = this.parameter("CoreMinCount", {
      type: "Number",
      description: "The minimum number of Core tasks (one per host); 0 pauses Core (scripts/pause.sh)",
      default: config.coreMinCount,
      minValue: 0,
      maxValue: config.coreMaxCount,
    }).valueAsNumber;

    const loadBalancerSecurityGroup = this.importSecurityGroup(
      "CoreLoadBalancerSecurityGroup",
      props.coreLoadBalancerSecurityGroup,
    );
    const coreSecurityGroup = this.importSecurityGroup("CoreSecurityGroup", props.coreSecurityGroup);
    const originVerify = props.coreOriginSecret.secretValue.unsafeUnwrap();

    // -----
    // Hosts
    // -----
    this.hosts = new EcsHosts(this, "Hosts", {
      component: "core",
      vpc: props.vpc,
      securityGroup: coreSecurityGroup,
      // Resolved at deploy time; an instance refresh replaces outdated hosts.
      machineImage: ecs.EcsOptimizedImage.amazonLinux2023(),
      instanceType: config.coreInstanceType,
      minCapacity: minCount,
      maxCapacity: config.coreMaxCount,
      cloudWatchAgentConfigParameter: props.cloudWatchAgentConfigParameter,
      cloudWatchAgentPolicy: props.cloudWatchAgentPolicy,
    });

    // ---------
    // IAM roles
    // ---------
    const autoFreezeRoleName = this.resourceName("core-auto-freeze-role");
    const autoFreezeRole = new iam.Role(this, "CoreAutoFreezeRole", {
      roleName: autoFreezeRoleName,
      description: "Assumed by the EventBridge Scheduler schedules Core creates to freeze leaderboards",
      assumedBy: new iam.ServicePrincipal("scheduler.amazonaws.com"),
      inlinePolicies: {
        [this.resourceName("core-auto-freeze-policy")]: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({ actions: ["sqs:SendMessage"], resources: [props.autoFreezeQueue.queueArn] }),
          ],
        }),
      },
    });
    this.nameTag(autoFreezeRole, autoFreezeRoleName);

    const executionRoleName = this.resourceName("core-execution-role");
    // Image, log and secret permissions are granted by the task definition.
    const executionRole = new iam.Role(this, "CoreExecutionRole", {
      roleName: executionRoleName,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
    });
    this.nameTag(executionRole, executionRoleName);

    const taskRoleName = this.resourceName("core-task-role");
    const taskRole = new iam.Role(this, "CoreTaskRole", {
      roleName: taskRoleName,
      assumedBy: new iam.ServicePrincipal("ecs-tasks.amazonaws.com"),
      managedPolicies: [props.adotPolicy],
      inlinePolicies: {
        [this.resourceName("core-task-policy")]: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              actions: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
              resources: [props.coreBucket.arnForObjects("*")],
            }),
            new iam.PolicyStatement({ actions: ["sqs:SendMessage"], resources: [props.submissionQueue.queueArn] }),
            new iam.PolicyStatement({
              actions: ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes"],
              resources: [
                props.submissionFailedQueue.queueArn,
                props.submissionJudgedQueue.queueArn,
                props.autoFreezeQueue.queueArn,
              ],
            }),
            new iam.PolicyStatement({ actions: ["iam:PassRole"], resources: [autoFreezeRole.roleArn] }),
            new iam.PolicyStatement({
              actions: [
                "scheduler:CreateSchedule",
                "scheduler:UpdateSchedule",
                "scheduler:DeleteSchedule",
                "scheduler:GetSchedule",
              ],
              resources: ["*"],
            }),
            new iam.PolicyStatement({
              actions: ["ssm:GetParameter"],
              resources: [
                `arn:${this.partition}:ssm:${this.region}:${this.account}:parameter/aws/reference/secretsmanager/${props.rootPasswordName}`,
              ],
            }),
            new iam.PolicyStatement({
              actions: ["secretsmanager:GetSecretValue"],
              resources: [props.rootPassword.secretArn],
            }),
          ],
        }),
      },
    });
    this.nameTag(taskRole, taskRoleName);

    // ---------------
    // Task definition
    // ---------------
    const logGroup = containerLogGroup(this, "core");
    const taskDefinitionName = this.resourceName("core-task");
    const taskDefinition = new ecs.TaskDefinition(this, "CoreTaskDefinition", {
      family: taskDefinitionName,
      compatibility: ecs.Compatibility.EC2,
      networkMode: ecs.NetworkMode.BRIDGE,
      cpu: "2048",
      memoryMiB: String(config.coreTaskMemory),
      taskRole,
      executionRole,
    });
    this.nameTag(taskDefinition, taskDefinitionName);

    const adot = addAdotSidecar(taskDefinition, {
      image: config.adotImage,
      logGroup,
      configParameter: props.adotConfigParameter,
    });

    const jdbcUrl = `jdbc:postgresql://${props.coreDb.dbInstanceEndpointAddress}:${props.coreDb.dbInstanceEndpointPort}/${props.coreDbName}`;

    // Applies the Flyway migrations before Core starts.
    const migration = taskDefinition.addContainer("migration", {
      containerName: "migration",
      image: ecs.ContainerImage.fromDockerImageAsset(coreMigrationImage(this)),
      essential: false,
      command: ["-connectRetries=60", "migrate"],
      logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: "migration" }),
      environment: {
        FLYWAY_URL: jdbcUrl,
        FLYWAY_USER: props.coreDbUsername,
        JAVA_ARGS: "-Xmx256m",
      },
      secrets: { FLYWAY_PASSWORD: ecs.Secret.fromSecretsManager(props.coreDbPassword) },
    });

    const core = taskDefinition.addContainer("core", {
      containerName: "core",
      image: ecs.ContainerImage.fromDockerImageAsset(coreImage(this)),
      essential: true,
      logging: ecs.LogDrivers.awsLogs({ logGroup, streamPrefix: "core" }),
      environment: {
        SPRING_PROFILES_ACTIVE: config.environment,
        ENV: config.environment,
        VERSION: config.appVersion,
        AWS_REGION: this.region,
        AWS_SSM_ROOT_PASSWORD_PARAMETER_NAME: `/aws/reference/secretsmanager/${props.rootPasswordName}`,
        AWS_S3_BUCKET: props.coreBucket.bucketName,
        AWS_S3_SIGNED_DOWNLOAD_URL_EXPIRATION_SECONDS: "3600",
        AWS_S3_SIGNED_UPLOAD_URL_EXPIRATION_SECONDS: "3600",
        AWS_SQS_SUBMISSION_QUEUE_URL: props.submissionQueue.queueUrl,
        AWS_SQS_SUBMISSION_FAILED_QUEUE_URL: props.submissionFailedQueue.queueUrl,
        AWS_SQS_SUBMISSION_JUDGED_QUEUE_URL: props.submissionJudgedQueue.queueUrl,
        AWS_SQS_AUTO_FREEZE_QUEUE_URL: props.autoFreezeQueue.queueUrl,
        AWS_SQS_AUTO_FREEZE_QUEUE_ARN: props.autoFreezeQueue.queueArn,
        AWS_AUTO_FREEZE_SCHEDULER_ROLE_ARN: autoFreezeRole.roleArn,
        DB_URL: jdbcUrl,
        DB_USER: props.coreDbUsername,
        REDIS_HOST: props.coreCacheEndpoint,
        REDIS_PORT: props.coreCachePort,
        REDIS_SSL_ENABLED: "true",
        OTEL_SDK_DISABLED: "false",
        OTEL_SERVICE_NAME: "core",
        OTEL_EXPORTER_OTLP_ENDPOINT: "http://adot:4318",
        OTEL_EXPORTER_OTLP_PROTOCOL: "http/protobuf",
        OTEL_TRACES_EXPORTER: "otlp",
        OTEL_METRICS_EXPORTER: "otlp",
        OTEL_LOGS_EXPORTER: "otlp",
        OTEL_PROPAGATORS: "tracecontext,baggage,xray",
        COOKIE_DOMAIN: config.domainName,
        COOKIE_SECURE: "true",
        ALLOWED_ORIGINS: `https://*.${config.domainName}`,
        SESSION_EXPIRATION_SECONDS: "43200",
        SESSION_ROOT_EXPIRATION_SECONDS: "900",
        API_PORT: "8080",
        // CloudFront and the load balancer each append to X-Forwarded-For; core
        // reads the client IP from the entry CloudFront adds.
        TRUSTED_PROXY_COUNT: "2",
        JAVA_TOOL_OPTIONS: `-XX:MaxRAM=${config.coreTaskMemory}m -XX:MaxRAMPercentage=65`,
      },
      secrets: {
        DB_PASSWORD: ecs.Secret.fromSecretsManager(props.coreDbPassword),
        REDIS_PASSWORD: ecs.Secret.fromSecretsManager(props.coreCacheAuthToken),
      },
      healthCheck: {
        command: ["CMD-SHELL", "curl -f http://localhost:8080/actuator/health || exit 1"],
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        retries: 3,
        startPeriod: cdk.Duration.seconds(60),
      },
      portMappings: [{ containerPort: 8080, hostPort: 0 }],
    });
    core.addLink(adot);
    core.addContainerDependencies(
      { container: migration, condition: ecs.ContainerDependencyCondition.SUCCESS },
      { container: adot, condition: ecs.ContainerDependencyCondition.HEALTHY },
    );

    // -------------------------
    // Application Load Balancer
    // -------------------------
    const loadBalancerName = this.resourceName("core-alb");
    this.loadBalancer = new elbv2.ApplicationLoadBalancer(this, "CoreLoadBalancer", {
      loadBalancerName,
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
      internetFacing: true,
      securityGroup: loadBalancerSecurityGroup,
      dropInvalidHeaderFields: true,
    });
    this.nameTag(this.loadBalancer, loadBalancerName);

    const targetGroupName = this.resourceName("core-tg");
    this.targetGroup = new elbv2.ApplicationTargetGroup(this, "CoreTargetGroup", {
      targetGroupName,
      vpc: props.vpc,
      targetType: elbv2.TargetType.INSTANCE,
      protocol: elbv2.ApplicationProtocol.HTTP,
      port: 80,
      deregistrationDelay: cdk.Duration.seconds(30),
      healthCheck: {
        port: "traffic-port",
        path: "/actuator/health",
        interval: cdk.Duration.seconds(15),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
        healthyHttpCodes: "200",
      },
    });
    this.nameTag(this.targetGroup, targetGroupName);

    const listener = this.loadBalancer.addListener("CoreListener", {
      protocol: elbv2.ApplicationProtocol.HTTP,
      port: 80,
      // The security group, from Security, already limits it to CloudFront.
      open: false,
      defaultAction: elbv2.ListenerAction.fixedResponse(403, { contentType: "text/plain", messageBody: "Forbidden" }),
    });
    const fromCloudFront = elbv2.ListenerCondition.httpHeader("X-Origin-Verify", [originVerify]);
    new elbv2.ApplicationListenerRule(this, "CoreHealthRule", {
      listener,
      priority: 5,
      conditions: [elbv2.ListenerCondition.pathPatterns(["/actuator/health"]), fromCloudFront],
      action: elbv2.ListenerAction.forward([this.targetGroup]),
    });
    new elbv2.ApplicationListenerRule(this, "CoreActuatorRule", {
      listener,
      priority: 10,
      conditions: [elbv2.ListenerCondition.pathPatterns(["/actuator", "/actuator/*"])],
      action: elbv2.ListenerAction.fixedResponse(404, { contentType: "text/plain", messageBody: "Not Found" }),
    });
    const forwardRule = new elbv2.ApplicationListenerRule(this, "CoreForwardRule", {
      listener,
      priority: 20,
      conditions: [fromCloudFront],
      action: elbv2.ListenerAction.forward([this.targetGroup]),
    });

    // -------
    // Service
    // -------
    const serviceName = this.resourceName("core-ecs-service");
    this.service = new ecs.Ec2Service(this, "CoreService", {
      serviceName,
      cluster: this.hosts.cluster,
      taskDefinition,
      desiredCount: minCount,
      capacityProviderStrategies: [{ capacityProvider: this.hosts.capacityProvider.capacityProviderName, weight: 1 }],
      healthCheckGracePeriod: cdk.Duration.seconds(300),
      placementStrategies: [ecs.PlacementStrategy.spreadAcross(ecs.BuiltInAttributes.AVAILABILITY_ZONE)],
      minHealthyPercent: 50,
      maxHealthyPercent: 200,
    });
    this.nameTag(this.service, serviceName);
    // ECS deployments deliberately have no circuit breaker (infrastructure/AGENTS.md).
    cdk.Annotations.of(this.service).acknowledgeWarning(
      "@aws-cdk/aws-ecs:shouldUseCircuitBreaker",
      "Rollbacks are handled by the deploy workflow",
    );
    this.targetGroup.addTarget(this.service.loadBalancerTarget({ containerName: "core", containerPort: 8080 }));
    // The capacity provider must be associated with the cluster, and the
    // target group with the load balancer, before the service is created.
    this.hosts.addServiceDependency(this.service);
    (this.service.node.defaultChild as cdk.CfnResource).addResourceDependency(
      forwardRule.node.defaultChild as cdk.CfnResource,
    );

    const scaling = this.service.autoScaleTaskCount({ minCapacity: minCount, maxCapacity: config.coreMaxCount });
    scaling.scaleOnCpuUtilization("CoreCpuScalingPolicy", {
      policyName: this.resourceName("core-cpu-scaling-policy"),
      targetUtilizationPercent: 70,
      scaleOutCooldown: cdk.Duration.seconds(60),
      scaleInCooldown: cdk.Duration.seconds(300),
    });

    // --------------------------------------------
    // CloudFront and DNS for HTTPS on api.<domain>
    // --------------------------------------------
    const apiDomain = `api.${config.domainName}`;
    this.distribution = new cloudfront.Distribution(this, "CoreDistribution", {
      domainNames: [apiDomain],
      certificate: props.certificate,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      sslSupportMethod: cloudfront.SSLMethod.SNI,
      priceClass: config.coreCloudFrontPriceClass as cloudfront.PriceClass,
      enableIpv6: true,
      httpVersion: cloudfront.HttpVersion.HTTP1_1,
      webAclId: props.coreWebAcl.attrArn,
      defaultBehavior: {
        origin: new origins.HttpOrigin(this.loadBalancer.loadBalancerDnsName, {
          protocolPolicy: cloudfront.OriginProtocolPolicy.HTTP_ONLY,
          httpPort: 80,
          httpsPort: 443,
          originSslProtocols: [cloudfront.OriginSslPolicy.TLS_V1_2],
          readTimeout: cdk.Duration.seconds(60),
          keepaliveTimeout: cdk.Duration.seconds(60),
          customHeaders: { "X-Origin-Verify": originVerify },
        }),
        allowedMethods: cloudfront.AllowedMethods.ALLOW_ALL,
        cachedMethods: cloudfront.CachedMethods.CACHE_GET_HEAD,
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.HTTPS_ONLY,
        compress: false,
        cachePolicy: cloudfront.CachePolicy.CACHING_DISABLED,
        originRequestPolicy: cloudfront.OriginRequestPolicy.ALL_VIEWER_EXCEPT_HOST_HEADER,
        responseHeadersPolicy: cloudfront.ResponseHeadersPolicy.SECURITY_HEADERS,
      },
    });
    this.nameTag(this.distribution, this.resourceName("core-cdn"));

    const hostedZone = this.hostedZone();
    const target = route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(this.distribution));
    new route53.ARecord(this, "CoreARecord", { zone: hostedZone, recordName: apiDomain, target });
    new route53.AaaaRecord(this, "CoreAaaaRecord", { zone: hostedZone, recordName: apiDomain, target });

    // Read by the deploy workflow and the scripts.
    this.output(
      "CoreAutoScalingGroupName",
      this.hosts.autoScalingGroup.autoScalingGroupName,
      "The name of the Auto Scaling group of the Core hosts",
    );
    this.output("CoreEndpoint", `https://${apiDomain}`, "The public endpoint of the core application");
  }
}
