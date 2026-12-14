import * as ec2 from "aws-cdk-lib/aws-ec2";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

/** The ECS dynamic host ports of tasks in bridge mode. */
const DYNAMIC_HOST_PORTS = ec2.Port.tcpRange(32768, 65535);
const POSTGRES = ec2.Port.tcp(5432);
const REDIS = ec2.Port.tcp(6379);
const HTTPS = ec2.Port.tcp(443);

export interface SecurityProps {
  readonly vpc: ec2.IVpc;
}

/**
 * The security groups. Core and Autojudge only reach the internet over HTTPS
 * (AWS APIs and image registries); Core also reaches the database and the
 * cache, and the scheduled Lambda functions the database. The core load
 * balancer only accepts HTTP from CloudFront.
 */
export class Security extends Component {
  public readonly coreDbSecurityGroup: ec2.SecurityGroup;
  public readonly coreCacheSecurityGroup: ec2.SecurityGroup;
  public readonly coreLoadBalancerSecurityGroup: ec2.SecurityGroup;
  public readonly coreSecurityGroup: ec2.SecurityGroup;
  public readonly autojudgeSecurityGroup: ec2.SecurityGroup;
  public readonly functionsSecurityGroup: ec2.SecurityGroup;

  constructor(scope: Construct, config: Config, props: SecurityProps) {
    super(scope, "Security", config);

    const group = (id: string, component: string, description: string) => {
      const name = this.resourceName(component);
      // Without allowAllOutbound, CDK keeps a rule that matches no traffic, so
      // the group has no egress until rules are added.
      const securityGroup = new ec2.SecurityGroup(this, id, {
        vpc: props.vpc,
        securityGroupName: name,
        description,
        allowAllOutbound: false,
      });
      this.nameTag(securityGroup, name);
      return securityGroup;
    };

    this.coreDbSecurityGroup = group("CoreDBSecurityGroup", "core-db-sg", "Security group for the database");
    this.coreCacheSecurityGroup = group("CoreCacheSecurityGroup", "core-cache-sg", "Security group for ElastiCache");
    this.coreLoadBalancerSecurityGroup = group(
      "CoreLoadBalancerSecurityGroup",
      "core-alb-sg",
      "Security group for the core load balancer",
    );
    this.coreSecurityGroup = group("CoreSecurityGroup", "core-sg", "Security group for the core application");
    this.autojudgeSecurityGroup = group(
      "AutojudgeSecurityGroup",
      "autojudge-sg",
      "Security group for the autojudge application",
    );
    this.functionsSecurityGroup = group(
      "FunctionsSecurityGroup",
      "functions-sg",
      "Security group for the scheduled Lambda functions",
    );

    // Core load balancer: HTTP from CloudFront only, to the core hosts.
    this.coreLoadBalancerSecurityGroup.addIngressRule(
      ec2.Peer.prefixList(config.cloudFrontPrefixListId),
      ec2.Port.tcp(80),
      "HTTP from CloudFront",
    );
    this.coreLoadBalancerSecurityGroup.addEgressRule(
      this.coreSecurityGroup,
      DYNAMIC_HOST_PORTS,
      "ECS dynamic host ports of the core tasks",
    );

    // Core: from the load balancer; to AWS APIs, the database and the cache.
    this.coreSecurityGroup.addIngressRule(
      this.coreLoadBalancerSecurityGroup,
      DYNAMIC_HOST_PORTS,
      "ECS dynamic host ports from the core load balancer",
    );
    this.coreSecurityGroup.addEgressRule(ec2.Peer.anyIpv4(), HTTPS, "HTTPS to AWS APIs and image registries");
    this.coreSecurityGroup.addEgressRule(this.coreDbSecurityGroup, POSTGRES, "PostgreSQL to the core database");
    this.coreSecurityGroup.addEgressRule(this.coreCacheSecurityGroup, REDIS, "Redis to the core cache");

    // Autojudge: to AWS APIs and image registries only.
    this.autojudgeSecurityGroup.addEgressRule(ec2.Peer.anyIpv4(), HTTPS, "HTTPS to AWS APIs and image registries");

    // Scheduled functions: to AWS APIs and the database.
    this.functionsSecurityGroup.addEgressRule(ec2.Peer.anyIpv4(), HTTPS, "HTTPS to AWS APIs");
    this.functionsSecurityGroup.addEgressRule(this.coreDbSecurityGroup, POSTGRES, "PostgreSQL to the core database");

    // Database and cache: no egress.
    this.coreDbSecurityGroup.addIngressRule(this.coreSecurityGroup, POSTGRES, "PostgreSQL from Core");
    this.coreDbSecurityGroup.addIngressRule(
      this.functionsSecurityGroup,
      POSTGRES,
      "PostgreSQL from the scheduled functions",
    );
    this.coreCacheSecurityGroup.addIngressRule(this.coreSecurityGroup, REDIS, "Redis from Core");
  }
}
