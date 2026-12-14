import * as cdk from "aws-cdk-lib";

import { Alarms } from "./components/Alarms";
import { Audit } from "./components/Audit";
import { Autojudge } from "./components/Autojudge";
import { Core } from "./components/Core";
import { Domain } from "./components/Domain";
import { Firewall } from "./components/Firewall";
import { Functions } from "./components/Functions";
import { Messaging } from "./components/Messaging";
import { Network } from "./components/Network";
import { Params } from "./components/Params";
import { Security } from "./components/Security";
import { Storage } from "./components/Storage";
import { Telemetry } from "./components/Telemetry";
import { Webapp } from "./components/Webapp";
import { CLOUDFRONT_REGION, ForsetiStack } from "./shared/base";
import { loadConfig } from "./shared/config";

/**
 * Defines production in `app` as two stacks, deployed together by
 * `cdk deploy --all`:
 *
 * - <appName>-<environment>-edge, in us-east-1: the wildcard certificate and
 *   the web ACL of the Core distribution, which CloudFront only accepts from
 *   that region.
 * - <appName>-<environment>, in config.region: everything else.
 *
 * The main stack reads the edge stack's values through a weak reference
 * (Fn::GetStackOutput, no exports), so CDK deploys the edge stack first.
 */
export function defineProduction(app: cdk.App) {
  cdk.CrossStackReferences.of(app).consume(cdk.ReferenceStrength.WEAK);
  const config = loadConfig(app.node);

  const edge = new ForsetiStack(app, {
    config,
    suffix: "edge",
    region: CLOUDFRONT_REGION,
    description:
      "Forseti production resources CloudFront reads from us-east-1: the wildcard certificate and the Core web ACL.",
  });
  const domain = new Domain(edge, config);
  const firewall = new Firewall(edge, config);

  const stack = new ForsetiStack(app, {
    config,
    description: "Forseti production: network, data stores, Core, Autojudge, webapp, functions, alarms, and audit.",
  });
  const params = new Params(stack, config);
  const network = new Network(stack, config);
  const security = new Security(stack, config, { vpc: network.vpc });

  const storage = new Storage(stack, config, {
    vpc: network.vpc,
    coreDbSecurityGroup: security.coreDbSecurityGroup,
    coreCacheSecurityGroup: security.coreCacheSecurityGroup,
    coreDbPassword: params.coreDbPassword,
    coreCacheAuthToken: params.coreCacheAuthToken,
  });
  const messaging = new Messaging(stack, config);
  const telemetry = new Telemetry(stack, config);

  const core = new Core(stack, config, {
    vpc: network.vpc,
    coreLoadBalancerSecurityGroup: security.coreLoadBalancerSecurityGroup,
    coreSecurityGroup: security.coreSecurityGroup,
    coreBucket: storage.coreBucket,
    coreDb: storage.coreDb,
    coreDbName: Storage.CORE_DB_NAME,
    coreDbUsername: Storage.CORE_DB_USERNAME,
    coreCacheEndpoint: storage.coreCacheEndpoint,
    coreCachePort: storage.coreCachePort,
    rootPassword: params.rootPassword,
    rootPasswordName: params.rootPasswordName,
    coreDbPassword: params.coreDbPassword,
    coreCacheAuthToken: params.coreCacheAuthToken,
    coreOriginSecret: params.coreOriginSecret,
    submissionQueue: messaging.submissionQueue,
    submissionFailedQueue: messaging.submissionFailedQueue,
    submissionJudgedQueue: messaging.submissionJudgedQueue,
    autoFreezeQueue: messaging.autoFreezeQueue,
    adotConfigParameter: telemetry.adotConfigParameter,
    adotPolicy: telemetry.adotPolicy,
    cloudWatchAgentConfigParameter: telemetry.cloudWatchAgentConfigParameter,
    cloudWatchAgentPolicy: telemetry.cloudWatchAgentPolicy,
    coreWebAcl: firewall.coreWebAcl,
    certificate: domain.certificate,
  });

  const autojudge = new Autojudge(stack, config, {
    vpc: network.vpc,
    autojudgeSecurityGroup: security.autojudgeSecurityGroup,
    coreBucket: storage.coreBucket,
    submissionQueue: messaging.submissionQueue,
    submissionJudgedQueue: messaging.submissionJudgedQueue,
    adotConfigParameter: telemetry.adotConfigParameter,
    adotPolicy: telemetry.adotPolicy,
    cloudWatchAgentConfigParameter: telemetry.cloudWatchAgentConfigParameter,
    cloudWatchAgentPolicy: telemetry.cloudWatchAgentPolicy,
  });

  const webapp = new Webapp(stack, config, {
    webappBucket: storage.webappBucket,
    certificate: domain.certificate,
  });

  const functions = new Functions(stack, config, {
    vpc: network.vpc,
    functionsSecurityGroup: security.functionsSecurityGroup,
    coreDb: storage.coreDb,
    coreDbName: Storage.CORE_DB_NAME,
    coreDbUsername: Storage.CORE_DB_USERNAME,
    coreDbPassword: params.coreDbPassword,
    coreBucket: storage.coreBucket,
  });

  const alarms = new Alarms(stack, config, {
    coreLoadBalancer: core.loadBalancer,
    coreTargetGroup: core.targetGroup,
    coreService: core.service,
    coreAutoScalingGroup: core.hosts.autoScalingGroup,
    autojudgeAutoScalingGroup: autojudge.hosts.autoScalingGroup,
    submissionQueue: messaging.submissionQueue,
    submissionFailedQueue: messaging.submissionFailedQueue,
    submissionDlq: messaging.submissionDlq,
    submissionJudgedDlq: messaging.submissionJudgedDlq,
    autoFreezeDlq: messaging.autoFreezeDlq,
    coreDb: storage.coreDb,
    coreCacheReplicationGroupId: storage.coreCacheReplicationGroupId,
    natInstance: network.natInstance,
    cleanupUncommittedAttachmentsFunction: functions.cleanupUncommittedAttachmentsFunction,
    exportContestFunction: functions.exportContestFunction,
  });

  const audit = new Audit(stack, config, { alertsTopic: alarms.alertsTopic });

  // Read by the plan workflow, which diffs with the deployed release and AMI.
  new cdk.CfnOutput(stack, "AppVersion", { value: config.appVersion, description: "The deployed release" });
  new cdk.CfnOutput(stack, "AutojudgeAmiId", {
    value: config.autojudgeAmiId,
    description: "The deployed Autojudge AMI",
  });

  return {
    config,
    edge,
    stack,
    params,
    domain,
    firewall,
    network,
    security,
    storage,
    messaging,
    telemetry,
    core,
    autojudge,
    webapp,
    functions,
    alarms,
    audit,
  };
}
