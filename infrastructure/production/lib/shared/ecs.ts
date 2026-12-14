import * as cdk from "aws-cdk-lib";
import * as autoscaling from "aws-cdk-lib/aws-autoscaling";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as iam from "aws-cdk-lib/aws-iam";
import * as logs from "aws-cdk-lib/aws-logs";
import type * as ssm from "aws-cdk-lib/aws-ssm";
import { Construct } from "constructs";

import type { Component } from "./base";

export interface EcsHostsProps {
  /** The component the hosts run, e.g. core: names are <identifier>-<component>-<resource>. */
  readonly component: string;
  readonly vpc: ec2.IVpc;
  readonly securityGroup: ec2.ISecurityGroup;
  readonly machineImage: ec2.IMachineImage;
  readonly instanceType: string;
  /** Unlimited CPU credits, for burstable instance types. */
  readonly unlimitedCpuCredits?: boolean;
  readonly minCapacity: number;
  readonly maxCapacity: number;
  /** The configuration of the CloudWatch agent, which the hosts run. */
  readonly cloudWatchAgentConfigParameter: ssm.IStringParameter;
  /** Lets the CloudWatch agent read its configuration and write metrics. */
  readonly cloudWatchAgentPolicy: iam.IManagedPolicy;
}

/**
 * An ECS cluster on an Auto Scaling group of EC2 hosts in the private subnets,
 * through a capacity provider that scales the group to the tasks (one task per
 * host) and keeps hosts with tasks from scale-in. Hosts require IMDSv2 with a
 * hop limit of 1, so containers in bridge mode cannot read the instance role
 * credentials, and their volumes are encrypted. They run the CloudWatch agent
 * with the given configuration, installing it at boot if the AMI lacks it.
 */
export class EcsHosts extends Construct {
  public readonly cluster: ecs.Cluster;
  public readonly autoScalingGroup: autoscaling.AutoScalingGroup;
  public readonly capacityProvider: ecs.AsgCapacityProvider;

  constructor(component: Component, id: string, props: EcsHostsProps) {
    super(component, id);
    const name = (resource: string) => component.resourceName(`${props.component}-${resource}`);

    const instanceRole = new iam.Role(this, "InstanceRole", {
      roleName: name("instance-role"),
      assumedBy: new iam.ServicePrincipal("ec2.amazonaws.com"),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName("service-role/AmazonEC2ContainerServiceforEC2Role"),
        props.cloudWatchAgentPolicy,
      ],
    });
    component.nameTag(instanceRole, name("instance-role"));

    const instanceProfile = new iam.InstanceProfile(this, "InstanceProfile", {
      instanceProfileName: name("instance-profile"),
      role: instanceRole,
    });

    this.cluster = new ecs.Cluster(this, "Cluster", {
      clusterName: name("cluster"),
      vpc: props.vpc,
    });
    component.nameTag(this.cluster, name("cluster"));

    // The capacity provider adds the ECS agent configuration.
    const userData = ec2.UserData.forLinux();

    const launchTemplate = new ec2.LaunchTemplate(this, "LaunchTemplate", {
      launchTemplateName: name("launch-template"),
      machineImage: props.machineImage,
      instanceType: new ec2.InstanceType(props.instanceType),
      cpuCredits: props.unlimitedCpuCredits ? ec2.CpuCredits.UNLIMITED : undefined,
      instanceProfile,
      securityGroup: props.securityGroup,
      httpTokens: ec2.LaunchTemplateHttpTokens.REQUIRED,
      httpPutResponseHopLimit: 1,
      userData,
    });
    // The root volume keeps the size of the AMI's snapshot, which CDK's block
    // device API cannot leave unset.
    const cfnLaunchTemplate = launchTemplate.node.defaultChild as ec2.CfnLaunchTemplate;
    cfnLaunchTemplate.addPropertyOverride("LaunchTemplateData.BlockDeviceMappings", [
      { DeviceName: "/dev/xvda", Ebs: { Encrypted: true, VolumeType: "gp3", DeleteOnTermination: true } },
    ]);
    component.nameTag(launchTemplate, name("launch-template"));
    // CDK would give the hosts the launch template's Name.
    cfnLaunchTemplate.addPropertyOverride("LaunchTemplateData.TagSpecifications", [
      { ResourceType: "instance", Tags: [{ Key: "Name", Value: name("instance") }] },
    ]);

    this.autoScalingGroup = new autoscaling.AutoScalingGroup(this, "AutoScalingGroup", {
      autoScalingGroupName: name("asg"),
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      launchTemplate,
      minCapacity: props.minCapacity,
      maxCapacity: props.maxCapacity,
      // Required by the capacity provider's managed termination protection.
      newInstancesProtectedFromScaleIn: true,
    });
    component.nameTag(this.autoScalingGroup, name("asg"));

    this.capacityProvider = new ecs.AsgCapacityProvider(this, "CapacityProvider", {
      capacityProviderName: name("capacity-provider"),
      autoScalingGroup: this.autoScalingGroup,
      machineImageType: ecs.MachineImageType.AMAZON_LINUX_2,
      enableManagedScaling: true,
      targetCapacityPercent: 100,
      enableManagedTerminationProtection: true,
      enableManagedDraining: true,
    });
    this.cluster.addAsgCapacityProvider(this.capacityProvider);
    this.cluster.addDefaultCapacityProviderStrategy([
      { capacityProvider: this.capacityProvider.capacityProviderName, weight: 1 },
    ]);

    // After the ECS agent configuration, so a failure to install or start the
    // CloudWatch agent (only installed here on AMIs without it) does not keep
    // the host out of the cluster.
    userData.addCommands(
      "rpm -q amazon-cloudwatch-agent || dnf install -y amazon-cloudwatch-agent",
      `/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c ssm:${props.cloudWatchAgentConfigParameter.parameterName}`,
    );
  }

  /**
   * Makes a service wait until the capacity provider is associated with the
   * cluster: ECS rejects a service whose capacity provider is not.
   */
  public addServiceDependency(service: ecs.BaseService): void {
    const cfnService = service.node.defaultChild as cdk.CfnResource;
    const cluster = this.cluster;
    // The cluster creates the association in an aspect, during synthesis: look
    // it up from an aspect that runs after the default ones.
    cdk.Aspects.of(cfnService).add(
      {
        visit(node) {
          if (node !== cfnService) return;
          const association = cluster.node
            .findAll()
            .find((child) => child instanceof ecs.CfnClusterCapacityProviderAssociations);
          if (association === undefined) {
            throw new Error(`${cluster.node.path} has no capacity provider association`);
          }
          cfnService.addResourceDependency(association as cdk.CfnResource);
        },
      },
      { priority: cdk.AspectPriority.READONLY },
    );
  }
}

/**
 * The log group of a component's containers, /ecs/<identifier>-<component>,
 * kept 7 days.
 */
export function containerLogGroup(scope: Component, component: string): logs.LogGroup {
  const name = `/ecs/${scope.resourceName(component)}`;
  const logGroup = new logs.LogGroup(scope, "LogGroup", {
    logGroupName: name,
    retention: logs.RetentionDays.ONE_WEEK,
    removalPolicy: cdk.RemovalPolicy.DESTROY,
  });
  scope.nameTag(logGroup, name);
  return logGroup;
}

export interface AdotSidecarProps {
  readonly image: string;
  readonly logGroup: logs.ILogGroup;
  readonly configParameter: ssm.IStringParameter;
}

/**
 * Adds the AWS Distro for OpenTelemetry collector, which the application
 * container reaches as http://adot:4318 through a link, and which reports
 * healthy before the application starts.
 */
export function addAdotSidecar(taskDefinition: ecs.TaskDefinition, props: AdotSidecarProps): ecs.ContainerDefinition {
  return taskDefinition.addContainer("adot", {
    containerName: "adot",
    image: ecs.ContainerImage.fromRegistry(props.image),
    essential: true,
    memoryLimitMiB: 128,
    logging: ecs.LogDrivers.awsLogs({ logGroup: props.logGroup, streamPrefix: "adot" }),
    secrets: { AOT_CONFIG_CONTENT: ecs.Secret.fromSsmParameter(props.configParameter) },
    healthCheck: {
      command: ["CMD", "/healthcheck"],
      interval: cdk.Duration.seconds(15),
      timeout: cdk.Duration.seconds(5),
      retries: 5,
      startPeriod: cdk.Duration.seconds(10),
    },
  });
}

/**
 * The service-linked role Application Auto Scaling uses for ECS services, so
 * scalable targets do not create a role of their own.
 */
export function ecsAutoScalingRole(component: Component): iam.IRole {
  return iam.Role.fromRoleArn(
    component,
    "EcsAutoScalingRole",
    `arn:${component.partition}:iam::${component.account}:role/aws-service-role/ecs.application-autoscaling.amazonaws.com/AWSServiceRoleForApplicationAutoScaling_ECSService`,
  );
}
