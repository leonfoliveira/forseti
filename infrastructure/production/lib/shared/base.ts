import * as path from "node:path";

import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as iam from "aws-cdk-lib/aws-iam";
import * as route53 from "aws-cdk-lib/aws-route53";
import { Construct, type IConstruct } from "constructs";

import type { Config } from "./config";

/** The region CloudFront reads certificates and web ACLs from. */
export const CLOUDFRONT_REGION = "us-east-1";

/** The root of the repository, where the applications' Docker contexts are. */
export const REPOSITORY_ROOT = path.resolve(__dirname, "..", "..", "..", "..");

export interface ForsetiStackProps {
  readonly config: Config;
  /** Appended to <appName>-<environment> in the stack name, if given. */
  readonly suffix?: string;
  readonly description: string;
  /** Defaults to config.region. */
  readonly region?: string;
}

/**
 * A production stack, named <appName>-<environment>[-<suffix>]. Every role it
 * creates, CDK's own included, gets the permissions boundary the deployment
 * requires, and every resource the stack tags.
 */
export class ForsetiStack extends cdk.Stack {
  public readonly config: Config;
  /** <appName>-<environment>, the prefix of every resource name. */
  public readonly identifier: string;

  constructor(scope: Construct, props: ForsetiStackProps) {
    const { config } = props;
    const identifier = `${config.appName}-${config.environment}`;
    const stackName = props.suffix === undefined ? identifier : `${identifier}-${props.suffix}`;
    super(scope, stackName, {
      stackName,
      description: props.description,
      env: { account: config.account, region: props.region ?? config.region },
      tags: { Project: config.appName, Environment: config.environment },
    });

    this.config = config;
    this.identifier = identifier;

    iam.PermissionsBoundary.of(this).apply(
      iam.ManagedPolicy.fromManagedPolicyName(this, "PermissionsBoundary", `${config.appName}-permissions-boundary`),
    );
  }

  /** The ForsetiStack a construct belongs to. */
  public static of(construct: IConstruct): ForsetiStack {
    const stack = cdk.Stack.of(construct);
    if (!(stack instanceof ForsetiStack)) {
      throw new Error(`${construct.node.path} is not in a ForsetiStack`);
    }
    return stack;
  }

  /** The existing public hosted zone of the domain, which no stack manages. */
  public hostedZone(): route53.IHostedZone {
    const existing = this.node.tryFindChild("HostedZone") as route53.IHostedZone | undefined;
    return (
      existing ??
      route53.HostedZone.fromHostedZoneAttributes(this, "HostedZone", {
        hostedZoneId: this.config.hostedZoneId,
        zoneName: this.config.domainName,
      })
    );
  }
}

/**
 * A part of production (the network, Core, the alarms...), with the naming
 * helpers of its stack.
 */
export class Component extends Construct {
  public readonly config: Config;
  /** <appName>-<environment>, the prefix of every resource name. */
  public readonly identifier: string;

  constructor(scope: Construct, id: string, config: Config) {
    super(scope, id);
    this.config = config;
    this.identifier = ForsetiStack.of(this).identifier;
  }

  public get account(): string {
    return cdk.Stack.of(this).account;
  }

  public get region(): string {
    return cdk.Stack.of(this).region;
  }

  public get partition(): string {
    return cdk.Stack.of(this).partition;
  }

  /** <appName>-<environment>-<component>, e.g. forseti-production-core-cluster. */
  public resourceName(component: string): string {
    return `${this.identifier}-${component}`;
  }

  /**
   * Sets the Name tag of a construct's own resource (a CloudFormation resource,
   * or the main resource of a higher-level construct), not of the resources it
   * contains. It is not propagated to the instances of an Auto Scaling group.
   */
  public nameTag(construct: IConstruct, name: string): void {
    const resource = construct instanceof cdk.CfnResource ? construct : construct.node.defaultChild;
    cdk.Tags.of(construct).add("Name", name, {
      applyToLaunchedInstances: false,
      priority: 200,
      includeResourceTypes: resource instanceof cdk.CfnResource ? [resource.cfnResourceType] : undefined,
    });
  }

  /**
   * A stack output named `name`, read by the workflows and scripts. Components
   * pass values to each other as objects.
   */
  public output(name: string, value: string, description: string): cdk.CfnOutput {
    return new cdk.CfnOutput(cdk.Stack.of(this), name, { value, description });
  }

  /**
   * A stack parameter named `name`, for values changed without a deploy
   * (pause.sh and resume.sh update the stack with its deployed template).
   */
  public parameter(name: string, props: cdk.CfnParameterProps): cdk.CfnParameter {
    return new cdk.CfnParameter(cdk.Stack.of(this), name, props);
  }

  /**
   * A security group of Security, which this component cannot add rules to:
   * every rule is defined there.
   */
  public importSecurityGroup(id: string, securityGroup: ec2.ISecurityGroup): ec2.ISecurityGroup {
    return ec2.SecurityGroup.fromSecurityGroupId(this, id, securityGroup.securityGroupId, {
      mutable: false,
      allowAllOutbound: false,
    });
  }

  /** The existing public hosted zone of the domain. */
  public hostedZone(): route53.IHostedZone {
    return ForsetiStack.of(this).hostedZone();
  }
}
