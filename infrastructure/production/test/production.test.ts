import * as fs from "node:fs";
import * as path from "node:path";

import * as cdk from "aws-cdk-lib";
import { Match, Template } from "aws-cdk-lib/assertions";

import { defineProduction } from "../lib/app";

const cdkJson = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "cdk.json"), "utf8"));

/** The values the deploy workflow passes with -c. */
const REQUIRED_CONTEXT = {
  hostedZoneId: "Z0123456789ABCDEFGHIJ",
  cloudFrontPrefixListId: "pl-b6a144df",
  appVersion: "v1.2.3",
  autojudgeAmiId: "ami-0123456789abcdef0",
};

function synth(context: Record<string, unknown> = {}) {
  const app = new cdk.App({ context: { ...cdkJson.context, ...REQUIRED_CONTEXT, ...context } });
  const production = defineProduction(app);
  return {
    ...production,
    edgeTemplate: Template.fromStack(production.edge),
    mainTemplate: Template.fromStack(production.stack),
  };
}

const production = synth();
const main = production.mainTemplate;
const edge = production.edgeTemplate;
const templates = [
  { stack: production.edge, template: edge },
  { stack: production.stack, template: main },
];

/** The resources of `type` in a template whose logical ID starts with `prefix` (the component). */
function resourcesOf(template: Template, type: string, prefix: string) {
  return Object.entries(template.findResources(type))
    .filter(([id]) => id.startsWith(prefix))
    .map(([, resource]) => resource);
}

describe("stacks", () => {
  test("are forseti-production in us-east-2 and forseti-production-edge in us-east-1, for CloudFront", () => {
    expect(templates.map(({ stack }) => [stack.stackName, stack.region])).toEqual([
      ["forseti-production-edge", "us-east-1"],
      ["forseti-production", "us-east-2"],
    ]);
    edge.resourceCountIs("AWS::CertificateManager::Certificate", 1);
    edge.resourceCountIs("AWS::WAFv2::WebACL", 1);
    expect(Object.keys(edge.toJSON().Resources)).toHaveLength(2);
  });

  test("deploy the edge stack first", () => {
    expect(production.stack.dependencies).toEqual([production.edge]);
  });

  test("use the forseti CDK bootstrap", () => {
    for (const { template } of templates) {
      template.hasParameter("BootstrapVersion", { Default: "/cdk-bootstrap/forseti/version" });
    }
  });

  test("reference each other without exports or custom resources", () => {
    for (const { stack, template } of templates) {
      const json = JSON.stringify(template.toJSON());
      expect([stack.stackName, json.includes("Fn::ImportValue")]).toEqual([stack.stackName, false]);
      const resources = Object.values(template.toJSON().Resources as Record<string, { Type: string }>);
      const custom = resources.filter(({ Type }) => Type.startsWith("Custom::") || Type.endsWith("CustomResource"));
      expect([stack.stackName, custom]).toEqual([stack.stackName, []]);
    }
  });

  test("never split a cross-stack value, which CloudFormation does not resolve", () => {
    const splitsOutput = (value: unknown): boolean => {
      if (Array.isArray(value)) return value.some(splitsOutput);
      if (value === null || typeof value !== "object") return false;
      const split = (value as Record<string, unknown>)["Fn::Split"];
      if (split !== undefined && JSON.stringify(split).includes("Fn::GetStackOutput")) return true;
      return Object.values(value).some(splitsOutput);
    };
    for (const { stack, template } of templates) {
      expect([stack.stackName, splitsOutput(template.toJSON())]).toEqual([stack.stackName, false]);
    }
  });

  test("stay well under the CloudFormation limits of a stack", () => {
    expect(Object.keys(main.toJSON().Resources).length).toBeLessThan(400);
    expect(Object.keys(main.toJSON().Outputs).length).toBeLessThan(150);
  });

  test("create Lambda functions only for applications/functions", () => {
    const functions = Object.values(main.findResources("AWS::Lambda::Function")).map(
      (resource) => resource.Properties.FunctionName as string,
    );
    expect(functions.sort()).toEqual([
      "forseti-production-cleanup-uncommitted-attachments",
      "forseti-production-export-contest",
    ]);
  });
});

describe("conventions", () => {
  test("every role is named forseti-production-* and has the permissions boundary", () => {
    const roles = Object.values(main.findResources("AWS::IAM::Role"));
    for (const role of roles) {
      expect(role.Properties.RoleName).toMatch(/^forseti-production-/);
      expect(JSON.stringify(role.Properties.PermissionsBoundary)).toContain(":policy/forseti-permissions-boundary");
    }
    expect(roles).toHaveLength(11);
    edge.resourceCountIs("AWS::IAM::Role", 0);
  });

  test("instances and launch templates require IMDSv2 with a hop limit of 1 and encrypt their volumes", () => {
    main.hasResourceProperties("AWS::EC2::Instance", {
      MetadataOptions: { HttpTokens: "required", HttpPutResponseHopLimit: 1 },
      BlockDeviceMappings: [Match.objectLike({ Ebs: Match.objectLike({ Encrypted: true }) })],
    });
    const launchTemplates = Object.values(main.findResources("AWS::EC2::LaunchTemplate"));
    expect(launchTemplates).toHaveLength(2);
    for (const launchTemplate of launchTemplates) {
      expect(launchTemplate.Properties.LaunchTemplateData).toMatchObject({
        MetadataOptions: { HttpTokens: "required", HttpPutResponseHopLimit: 1 },
        BlockDeviceMappings: [expect.objectContaining({ Ebs: expect.objectContaining({ Encrypted: true }) })],
      });
    }
  });

  test("every bucket denies requests without TLS", () => {
    const denyInsecure = expect.objectContaining({
      Effect: "Deny",
      Action: "s3:*",
      Condition: { Bool: { "aws:SecureTransport": "false" } },
    });
    const policies = Object.values(main.findResources("AWS::S3::BucketPolicy"));
    main.resourceCountIs("AWS::S3::Bucket", 3);
    expect(policies).toHaveLength(3);
    for (const policy of policies) {
      expect(policy.Properties.PolicyDocument.Statement).toEqual(expect.arrayContaining([denyInsecure]));
    }
  });

  test("container and function logs are kept 7 days", () => {
    for (const logGroup of Object.values(main.findResources("AWS::Logs::LogGroup"))) {
      expect(logGroup.Properties.RetentionInDays).toBe(7);
    }
  });

  test("application images are built by the deploy into the forseti bootstrap repository", () => {
    const images = Object.values(main.findResources("AWS::ECS::TaskDefinition")).flatMap((taskDefinition) =>
      taskDefinition.Properties.ContainerDefinitions.map((container: { Name: string; Image: unknown }) => ({
        name: container.Name,
        image: JSON.stringify(container.Image),
      })),
    );
    expect(images.map(({ name }) => name).sort()).toEqual(["adot", "adot", "autojudge", "core", "migration"]);
    for (const { name, image } of images.filter(({ name }) => name !== "adot")) {
      expect([name, image]).toEqual([name, expect.stringMatching(/cdk-forseti-container-assets-.*:[0-9a-f]{64}"/)]);
    }
  });

  test("every function runs the same functions image, with its own handler", () => {
    const functions = Object.values(main.findResources("AWS::Lambda::Function"));
    const uris = new Set(functions.map((fn) => JSON.stringify(fn.Properties.Code.ImageUri)));
    expect(uris.size).toBe(1);
    expect(functions.map((fn) => fn.Properties.ImageConfig.Command).sort()).toEqual([
      ["cleanupUncommittedAttachments/index.handler"],
      ["exportContest/index.handler"],
    ]);
  });

  test("outputs read by the workflows and scripts keep their names", () => {
    for (const name of [
      "AppVersion",
      "AutojudgeAmiId",
      "NatInstanceId",
      "CoreBucketName",
      "WebappBucketName",
      "CoreDBInstanceIdentifier",
      "CoreDBDomain",
      "CoreCacheDomain",
      "RumAppMonitorId",
      "RumIdentityPoolId",
      "CoreAutoScalingGroupName",
      "CoreEndpoint",
      "AutojudgeAutoScalingGroupName",
      "WebappEndpoint",
      "WebappCloudfrontDistributionId",
      "FunctionsScheduleGroupName",
      "TrailName",
      "TrailBucketName",
    ]) {
      main.hasOutput(name, { Description: Match.anyValue() });
    }
    main.hasOutput("AppVersion", { Value: "v1.2.3" });
    main.hasOutput("AutojudgeAmiId", { Value: "ami-0123456789abcdef0" });
  });

  test("security group rules are only defined in Security", () => {
    for (const type of ["AWS::EC2::SecurityGroupIngress", "AWS::EC2::SecurityGroupEgress"]) {
      for (const id of Object.keys(main.findResources(type))) {
        expect(id).toMatch(/^Security/);
      }
    }
  });
});

describe("firewall (edge stack)", () => {
  test("has no allow list by default", () => {
    const firewall = edge;
    firewall.resourceCountIs("AWS::WAFv2::IPSet", 0);
    const [webAcl] = Object.values(firewall.findResources("AWS::WAFv2::WebACL"));
    expect(webAcl.Properties.Rules.map((rule: { Name: string }) => rule.Name)).toEqual([
      "ip-reputation",
      "known-bad-inputs",
      "sign-in-rate-limit",
      "rate-limit",
    ]);
  });

  test("lets allowed IPs skip every rule, the rate limits included", () => {
    const firewall = synth({ coreAllowedIpCidrs: "203.0.113.10/32, 198.51.100.0/24" }).edgeTemplate;
    firewall.hasResourceProperties("AWS::WAFv2::IPSet", { Addresses: ["203.0.113.10/32", "198.51.100.0/24"] });
    const [webAcl] = Object.values(firewall.findResources("AWS::WAFv2::WebACL"));
    expect(webAcl.Properties.Rules[0]).toMatchObject({ Name: "allowed-ips", Priority: 0, Action: { Allow: {} } });
  });
});

describe("messaging", () => {
  test("sends submissions that fail three times to submission-failed-queue, and then to submission-dlq", () => {
    const messaging = main;
    const queues = messaging.findResources("AWS::SQS::Queue");
    const idOf = (name: string) =>
      Object.keys(queues).find((id) => queues[id].Properties.QueueName === `forseti-production-${name}`)!;
    const redrive = (name: string) => queues[idOf(name)].Properties.RedrivePolicy;

    expect(redrive("submission-queue")).toEqual({
      deadLetterTargetArn: { "Fn::GetAtt": [idOf("submission-failed-queue"), "Arn"] },
      maxReceiveCount: 3,
    });
    expect(redrive("submission-failed-queue").deadLetterTargetArn).toEqual({
      "Fn::GetAtt": [idOf("submission-dlq"), "Arn"],
    });
    expect(queues[idOf("submission-queue")].Properties.VisibilityTimeout).toBe(300);
  });
});

describe("core", () => {
  const core = main;

  test("keeps CoreMinCount a stack parameter, for pause and resume", () => {
    core.hasParameter("CoreMinCount", { Type: "Number", Default: 1, MinValue: 0 });
    core.hasResourceProperties("AWS::ECS::Service", {
      ServiceName: "forseti-production-core-ecs-service",
      DesiredCount: { Ref: "CoreMinCount" },
    });
    core.hasResourceProperties("AWS::AutoScaling::AutoScalingGroup", {
      AutoScalingGroupName: "forseti-production-core-asg",
      MinSize: { Ref: "CoreMinCount" },
    });
  });

  test("only serves requests from its CloudFront distribution", () => {
    core.hasResourceProperties("AWS::ElasticLoadBalancingV2::Listener", {
      DefaultActions: [
        Match.objectLike({ Type: "fixed-response", FixedResponseConfig: Match.objectLike({ StatusCode: "403" }) }),
      ],
    });
    core.hasResourceProperties("AWS::ElasticLoadBalancingV2::ListenerRule", {
      Priority: 20,
      Conditions: [
        Match.objectLike({
          Field: "http-header",
          HttpHeaderConfig: Match.objectLike({ HttpHeaderName: "X-Origin-Verify" }),
        }),
      ],
    });
  });

  test("trusts the two proxies in front of Core for the client IP", () => {
    const [taskDefinition] = resourcesOf(core, "AWS::ECS::TaskDefinition", "Core");
    const container = taskDefinition.Properties.ContainerDefinitions.find((c: { Name: string }) => c.Name === "core");
    expect(container.Environment).toContainEqual({ Name: "TRUSTED_PROXY_COUNT", Value: "2" });
  });

  test("waits for the capacity provider and the forward rule before creating the service", () => {
    const [service] = resourcesOf(core, "AWS::ECS::Service", "Core");
    const associations = Object.keys(core.findResources("AWS::ECS::ClusterCapacityProviderAssociations")).filter((id) =>
      id.startsWith("Core"),
    );
    const forwardRule = Object.keys(
      core.findResources("AWS::ElasticLoadBalancingV2::ListenerRule", { Properties: { Priority: 20 } }),
    );
    expect(service.DependsOn).toEqual(expect.arrayContaining([...associations, ...forwardRule]));
  });
});

describe("autojudge", () => {
  test("runs burstable hosts with unlimited CPU credits", () => {
    main.hasResourceProperties("AWS::EC2::LaunchTemplate", {
      LaunchTemplateName: "forseti-production-autojudge-launch-template",
      LaunchTemplateData: Match.objectLike({ CreditSpecification: { CpuCredits: "unlimited" } }),
    });
  });

  test("leaves the credits of other instance types alone", () => {
    synth({ autojudgeInstanceType: "m7i.large" }).mainTemplate.hasResourceProperties("AWS::EC2::LaunchTemplate", {
      LaunchTemplateName: "forseti-production-autojudge-launch-template",
      LaunchTemplateData: Match.objectLike({ CreditSpecification: Match.absent() }),
    });
  });

  test("only places tasks on hosts with the release's AMI", () => {
    main.hasResourceProperties("AWS::ECS::Service", {
      PlacementConstraints: [
        { Type: "distinctInstance" },
        { Type: "memberOf", Expression: "attribute:ecs.ami-id == ami-0123456789abcdef0" },
      ],
    });
  });
});

describe("host metrics", () => {
  test("the Core and Autojudge hosts start the CloudWatch agent with its configuration", () => {
    const launchTemplates = Object.values(main.findResources("AWS::EC2::LaunchTemplate"));
    for (const launchTemplate of launchTemplates) {
      const userData = JSON.stringify(launchTemplate.Properties.LaunchTemplateData.UserData);
      expect(userData).toContain("amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s -c ssm:");
    }
    const [parameter] = resourcesOf(main, "AWS::SSM::Parameter", "TelemetryCloudWatchAgentConfig");
    const agentConfig = JSON.parse(parameter.Properties.Value);
    expect(agentConfig.metrics.append_dimensions).toEqual({ AutoScalingGroupName: "${aws:AutoScalingGroupName}" });
    expect(Object.keys(agentConfig.metrics.metrics_collected)).toEqual(["cpu", "mem", "disk"]);
  });

  test("the host alarms read the metrics of each Auto Scaling group", () => {
    for (const component of ["core", "autojudge"]) {
      for (const [resource, metricName] of [
        ["cpu", "cpu_usage_active"],
        ["memory", "mem_used_percent"],
        ["disk", "disk_used_percent"],
      ]) {
        main.hasResourceProperties("AWS::CloudWatch::Alarm", {
          AlarmName: `forseti-production-${component}-host-${resource}-alarm`,
          Namespace: "CWAgent",
          MetricName: metricName,
          Dimensions: [{ Name: "AutoScalingGroupName", Value: Match.anyValue() }],
        });
      }
    }
  });
});

describe("alarms", () => {
  test("notify the alerts topic on ALARM and OK", () => {
    const alarms = main;
    const all = resourcesOf(alarms, "AWS::CloudWatch::Alarm", "Alarms");
    expect(all).toHaveLength(24);
    const [topic] = Object.keys(alarms.findResources("AWS::SNS::Topic"));
    for (const alarm of all) {
      expect(alarm.Properties.AlarmActions).toEqual([{ Ref: topic }]);
      expect(alarm.Properties.OKActions).toEqual([{ Ref: topic }]);
    }
  });

  test("subscribe the alert email only when one is set", () => {
    main.resourceCountIs("AWS::SNS::Subscription", 0);
    synth({ alertEmail: "alerts@example.com" }).mainTemplate.hasResourceProperties("AWS::SNS::Subscription", {
      Protocol: "email",
      Endpoint: "alerts@example.com",
    });
  });
});

describe("audit", () => {
  test("can leave out GuardDuty and Access Analyzer, which a region allows only once", () => {
    const audit = synth({ guardDutyEnabled: "false", accessAnalyzerEnabled: "false" }).mainTemplate;
    audit.resourceCountIs("AWS::GuardDuty::Detector", 0);
    audit.resourceCountIs("AWS::Events::Rule", 0);
    audit.resourceCountIs("AWS::AccessAnalyzer::Analyzer", 0);
    audit.resourceCountIs("AWS::CloudTrail::Trail", 1);
  });
});

describe("config", () => {
  test("requires the values the deploy workflow passes", () => {
    const app = new cdk.App({ context: { ...cdkJson.context } });
    expect(() => defineProduction(app)).toThrow(/hostedZoneId is required[\s\S]*appVersion is required/);
  });

  test("rejects invalid values", () => {
    expect(() => synth({ coreMinCount: 3, coreMaxCount: 2 })).toThrow(/coreMinCount \(3\) must be at most/);
    expect(() => synth({ coreDbInstanceClass: "t3.micro" })).toThrow(/coreDbInstanceClass must match/);
    expect(() => synth({ coreAllowedIpCidrs: "10.0.0.1" })).toThrow(/IPv4 CIDR blocks/);
  });
});
