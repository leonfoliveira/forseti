# Infrastructure agent guide

This file applies to `infrastructure/` and everything below it.

## Layout

The production environment is split in two, and this guide covers the first part:

- The **infrastructure** (`infrastructure/production/`): everything that does not depend
  on a release. No template here takes a release version, an image tag, or an AMI built
  for a release, and every stack can be deployed before the first release exists.
- The **deployment** ([deployment/AGENTS.md](../deployment/AGENTS.md)): what runs a release
  on that infrastructure (the ECS services and task definitions, the Autojudge hosts on the
  release AMI, the Lambda functions), its Packer template, and its build scripts.

Contents:

- `production/`: CloudFormation definition of the AWS production infrastructure.
  - `stacks/<NN>-<name>.yaml`: one template per stack, deployed as the stack
    `forseti-production-<NN>-<name>`: `01-params` (Secrets Manager passwords, the cache
    AUTH token, and the CloudFront origin secret), `02-domain` (wildcard ACM certificate,
    in `us-east-1`), `03-firewall` (AWS WAF web ACL of the Core distribution, in
    `us-east-1`), `04-network` (VPC, two public and two private subnets, NAT instance, S3
    gateway endpoint), `05-security` (security groups and the permissions boundary ARN),
    `06-repositories`, `07-storage` (buckets, RDS, ElastiCache, DNS
    records), `08-messaging`, `09-telemetry` (ADOT collector configuration and policy,
    CloudWatch agent configuration and policy of the hosts, CloudWatch RUM), `10-core` (the Core cluster, its Auto Scaling group of hosts on the
    ECS-optimized AMI and capacity provider, the Core roles, ALB, and CloudFront),
    `11-autojudge` (the Autojudge cluster and roles), `12-webapp` (the webapp CloudFront
    distribution), `13-functions` (the roles and log groups of the Lambda functions of
    `applications/functions/`, and the EventBridge Scheduler schedules of the scheduled
    ones), `14-alarms` (alerts SNS topic and CloudWatch alarms, host CPU, memory and disk included), and `15-audit`
    (CloudTrail, GuardDuty, IAM Access Analyzer, cost budget).
  - `scripts/`: the stack tooling, shared with the deployment: `common.sh` (the
    infrastructure and deployment stack lists, names, regions, templates, parameter
    resolution), `deploy-stack.sh`, `rollback.sh`, `plan-stack.sh`,
    `resolve-inputs.sh` (hosted zone and CloudFront prefix list), `refresh-core-hosts.sh`,
    `destroy-all.sh`, `pause.sh`, and `resume.sh`.
  - `deploy-policy.json` and `plan-policy.json`: IAM policies of the GitHub Actions users.
  - `permissions-boundary.json`: the `forseti-permissions-boundary` policy, created by
    hand, that every stack role must carry; the deploy policy only lets the deploy user
    create and change roles that have it.
- `development/`: telemetry-free Docker Compose stack for local development (Floci
  emulates AWS; its CloudFormation template also defines the scheduled functions as
  Lambda functions on the `forseti-functions` image, unscheduled).
- `regression/`: telemetry-free Docker Compose stack used by `test/regression/`.
- [README.md](README.md): required steps before the first production deploy.

## How the infrastructure and the deployment meet

The only contract between them is a set of SSM parameters (String, or StringList for
lists) that the infrastructure stacks publish, named
`<AppName>-<Environment>-infrastructure-<value>` (for example
`forseti-production-infrastructure-core-db-endpoint`), in a `Deployment parameters`
section of the stack that owns the value. The deployment never reads the outputs of an
infrastructure stack, and the infrastructure reaches the deployment only through names
and aliases it fixes itself, never through deployment outputs:

- Each deployment template declares what it needs as `AWS::SSM::Parameter::Value<...>`
  parameters whose default is the SSM parameter name, so CloudFormation reads the current
  values on every deploy. `deploy-stack.sh` always passes those defaults (so a stack
  never keeps a value from before a parameter became SSM-typed) and, besides them, only
  the release values (`CFN_AppVersion`, `CFN_AutojudgeAmiId`, `CFN_DeploymentId`).
- The deploy workflow and the deployment scripts read the rest (image repositories,
  endpoints, the webapp bucket and distribution, the RUM IDs) with
  `deployment/production/scripts/parameters.sh`, and `check-ready.sh` refuses to deploy
  until every one of them exists.
- `10-core` publishes the cluster, capacity provider, target group, roles, and log group
  that `deployment-01-core` uses, and the name of the Core service, which
  `deployment-01-core` creates and `14-alarms` watches. `11-autojudge` does the same for
  `deployment-02-autojudge`, plus the name of the Autojudge Auto Scaling group, which
  `deployment-02-autojudge` creates and the host alarms of `14-alarms`, `pause.sh`, and
  `destroy-all.sh` use.
- `13-functions` publishes the name, role, and log group of each function, and the alias
  (`live`) that its schedules invoke; `deployment-03-functions` creates the functions
  with those names and points the alias at the version it publishes.
- The Core hosts of `10-core` have no minimum: the capacity provider starts them for the
  tasks of `deployment-01-core`, so the clusters have no host before the first release.

Keep it that way: an infrastructure template must not take `AppVersion`, an image, an
AMI built for a release, or an output of a `deployment-*` stack, and a deployment
template must not take an infrastructure output. When the deployment needs a new value,
publish it as an SSM parameter in the stack that owns it and add the parameter to the
deployment template (or to `webapp_parameters` in `parameters.sh`). Renaming or removing
a published parameter breaks the next release deploy: publish the new name first, deploy
a release that uses it, then remove the old one. Outputs stay only for what other
infrastructure stacks and the infrastructure scripts read.

## How stacks are wired

An infrastructure stack consumes the outputs of the previous ones through parameters
with the same names: an output `CoreBucketArn` of `07-storage` fills the `CoreBucketArn`
parameter of `10-core`. `deploy-stack.sh` resolves each parameter a template declares from
the `CFN_<name>` environment variable, or else, for an infrastructure stack only, from the
outputs of the deployed `forseti-production-*` stacks (in `us-east-2` and `us-east-1`);
parameters with neither keep their template default. A deployment stack reads the
infrastructure from SSM instead (see above). Values no stack outputs come from the workflows:
`CFN_DomainName`, `CFN_HostedZoneId` (looked up in Route 53),
`CFN_CloudFrontPrefixListId` (the `com.amazonaws.global.cloudfront.origin-facing`
managed prefix list, looked up in EC2), and `CFN_AlertEmail` (the `ALERT_EMAIL`
GitHub variable) for the infrastructure; `CFN_AppVersion` (the release tag),
`CFN_AutojudgeAmiId` (built by Packer), and `CFN_DeploymentId` for the deployment.
After a deploy the script exports the stack outputs as `CFN_<output name>` for the later
workflow steps; `export-outputs.sh` exports those of every deployed stack.

## How the infrastructure is deployed

`.github/workflows/deploy-production-infrastructure.yaml` (**Deploy Production Infrastructure**)
runs manually, from the selected branch, independently of releases: before the first
release, and whenever the infrastructure changes. It refuses to run while production is
paused, then:

1. Resolves the hosted zone and the CloudFront prefix list (`resolve-inputs.sh`).
2. Deploys `01-params` to `15-audit`, in order.
3. Starts an instance refresh of the Core Auto Scaling group (`refresh-core-hosts.sh`),
   which replaces only hosts whose launch template version (the ECS-optimized AMI) is
   outdated. It only warns when it fails.

An infrastructure change must keep working with the deployed release, which reads the
new SSM parameter values only on its next deploy. Releases are deployed by **Deploy Production**
(see [deployment/AGENTS.md](../deployment/AGENTS.md)), which refuses to run until every
infrastructure stack exists.

`.github/workflows/plan-production-infrastructure.yaml` runs `plan-stack.sh` for every infrastructure
stack on each push to `main`: it creates a change set, prints its changes, and deletes it.

### Failure and rollback behavior

Both deploy workflows roll back the same way. Before changing a stack, `deploy-stack.sh`
saves its deployed template and parameter values under `$RUNNER_TEMP/forseti-rollback/`.
When a step fails or the run is cancelled, the last step of the job runs `rollback.sh`,
which updates every stack deployed in that job back to its saved template and
parameters, in the reverse order of the deploy:

- It first waits for a stack that is still being changed (a cancelled run leaves its
  last update running) and continues the rollback of a stack in
  `UPDATE_ROLLBACK_FAILED`. The stack whose update failed was already rolled back by
  CloudFormation, so restoring it changes nothing.
- Stacks the run created (including a `ROLLBACK_COMPLETE` stack, which
  `deploy-stack.sh` deletes and creates again) are left in place; the next run updates
  them, or deletes and creates again the ones whose creation failed.
- A stack that cannot be restored does not stop the others; the step lists the stacks
  to correct by hand and fails.

Only CloudFormation stacks are restored, and a run only restores its own stacks: a
failed release does not roll back the infrastructure, and the reverse. The instance
refresh of the Core hosts is not undone: hosts already replaced keep running, and the
restored launch template applies to the next refresh.

Keep `deploy-stack.sh` as the only way the workflows change a stack, so every change
is saved for the rollback, and keep steps after the stack deploys that must not roll
back a complete deploy (like the instance refresh) non-fatal.
Re-running a workflow does not restore anything from a previous attempt.

Never add steps that need a human or a local file; the workflows are the only deploy path.

## Operating production

`.github/workflows/destroy-production.yaml` (manual, with a typed confirmation) runs
`production/scripts/destroy-all.sh`, which deletes the deployment stacks and then the
infrastructure stacks in reverse order, removes the scale-in protection of the Auto
Scaling group hosts and empties the buckets and ECR repositories first, and deregisters
the Packer AMIs.

`.github/workflows/pause-production.yaml` (manual, with a typed confirmation, plus a
daily run that only acts while paused) runs `production/scripts/pause.sh`: it sets
`CoreMinCount` of `deployment-01-core` and `AutojudgeMinCount` of
`deployment-02-autojudge` to `0` with `update-stack --use-previous-template` (after
disabling the actions of the `14-alarms` alarms), then disables the schedules of
`13-functions` (`FunctionsScheduleGroupName`) and stops the database and the NAT instance.
Production is paused while `CoreMinCount` is `0`; both deploy workflows refuse to run
then. `.github/workflows/resume-production.yaml` runs `production/scripts/resume.sh`,
which starts them again, enables the schedules, restores the counts, and enables the
alarm actions. When adding a resource that can be
stopped, stop it in `pause.sh` and start it in `resume.sh`. When adding a component or
a resource whose failure needs attention (a queue, a data store, a function), add its
alarms to `14-alarms`, notifying `AlertsTopic` on ALARM and OK. When
adding an infrastructure stack, add it to `infrastructure_stacks` in `common.sh` and to
the deploy and plan workflows; when it is not deployed in `AWS_REGION`, update
`stack_region`. When adding a bucket or repository that can hold data, empty it in
`destroy-all.sh`.

## Conventions

- Every template that names resources takes `AppName` and `Environment` (defaults
  `forseti` and `production`). Resource names are `<AppName>-<Environment>-<component>-<resource>`,
  for example `forseti-production-core-instance-role`. ECR repositories omit the
  environment (`forseti-<image>`) because they are shared by the stack.
- Set the `Name` tag to the resource name.
- Pass values between stacks through outputs and parameters with the same name; do not
  use `Fn::ImportValue`, so a stack can be replaced without unexporting its values.
- Every parameter, output, and published SSM parameter has a `Description`. Keep outputs
  in sync with what the infrastructure scripts read (`CoreAutoScalingGroupName` in
  `refresh-core-hosts.sh`; `AutojudgeAutoScalingGroupName`, `CoreDBInstanceIdentifier`,
  the image repositories, `TrailName`, `TrailBucketName` in `destroy-all.sh`;
  `FunctionsScheduleGroupName` in `common.sh`) and with the parameters of the later
  infrastructure stacks, and the published SSM parameters in sync with the deployment
  templates and `parameters.sh`.
- Use Secrets Manager for secrets and inject them into tasks with ECS `Secrets`. Never
  put secret values in `Environment`, outputs, workflows, or docs.
- Scope IAM actions and resources as narrowly as the service allows. Templates that
  name IAM resources need `CAPABILITY_NAMED_IAM`, which `deploy-stack.sh` grants.
- Every IAM role sets `PermissionsBoundary: !Ref PermissionsBoundaryArn` (an output of
  `05-security`) and is named `forseti-production-*`; the deploy user cannot create it
  otherwise. When a role needs an action that `permissions-boundary.json` does not
  allow, add it there too and tell the user to update the policy in AWS by hand.
- EC2 instances and launch templates require IMDSv2 with a hop limit of 1 and encrypted
  EBS volumes. Data stores are encrypted at rest; buckets deny requests without TLS.
- Only the core ALB and the NAT instance run in the public subnets. Core, Autojudge, the
  database, and the cache run in the private subnets, whose outbound traffic goes
  through the NAT instance (an EC2 instance, not a NAT gateway) and S3 traffic through the
  gateway endpoint. The scheduled functions run in the private subnets too, with
  the `functions-sg` security group (HTTPS out, PostgreSQL to the database). Core and
  Autojudge run on ECS with the EC2 launch type through
  capacity providers backed by Auto Scaling groups (one task per host), with no
  Fargate. Keep new resources small and cost-aware.
- The core ALB only accepts HTTP from CloudFront (the origin-facing prefix list) and
  only forwards requests with the `X-Origin-Verify` header the Core distribution adds;
  `/actuator` paths are not served through it, except `/actuator/health` (used by the
  README status badge). The Core hosts only accept the ECS
  dynamic host ports (32768-65535) from the ALB. Core and Autojudge egress is limited to
  HTTPS, plus PostgreSQL and Redis from Core to the database and cache security groups.
- Core reads the client IP, for the contest IP rules, from `X-Forwarded-For`, skipping
  the entries its trusted proxies append: CloudFront appends the viewer address and the
  ALB the CloudFront address, so the core task (`deployment-01-core`) sets
  `TRUSTED_PROXY_COUNT` to 2. Keep it in
  step with the number of proxies in front of Core, and keep the ALB's
  `X-Forwarded-For` processing mode at `append`.
- Rate limits are AWS WAF rules in `03-firewall`, not application code.
- Resources with a fixed physical name cannot be replaced by CloudFormation: when a
  change requires replacement (for example a new subnet group for RDS or ElastiCache,
  or an ECS service switching from a launch type to a capacity provider), rename them in
  the same change.
- Container images are tagged with `AppVersion`, never `latest`; only the deployment
  stacks reference them.
- The Core and Autojudge hosts run the CloudWatch agent with the configuration of
  `09-telemetry` (`CloudWatchAgentConfigParameterName`), started by the launch template
  user data after the ECS configuration, so an agent failure never keeps a host out of
  its cluster. Core hosts install it at boot; the Packer AMI includes it for Autojudge.
  It sends `cpu_usage_active`, `mem_used_percent`, and `disk_used_percent` (`/`) to the
  `CWAgent` namespace with only the `AutoScalingGroupName` dimension, which the host
  alarms of `14-alarms` watch. Keep the metric names and dimensions of both in step.
- Send container output to a CloudWatch log group of the component
  (`/ecs/<AppName>-<Environment>-<component>`, 7-day retention) with the `awslogs`
  driver. Lambda functions log to `/aws/lambda/<function name>`, also kept 7 days.
- Lambda functions use the functions image tagged `AppVersion` (in
  `deployment-03-functions`). Scheduled ones are invoked through their `live` alias by
  EventBridge Scheduler (not EventBridge rules); manual ones, like
  `exportContest`, have no schedule. The core bucket's lifecycle rule expires their
  exports (`exports/`) after 7 days. See [applications/functions/AGENTS.md](../applications/functions/AGENTS.md)
  to add one.
- Keep templates (infrastructure and deployment) under 51,200 bytes: `deploy-stack.sh` passes them inline, without an
  S3 bucket, and the check workflow fails above it. Keep the compact flow style
  (`- { Name: X, Value: Y }`); formatters that expand it can add kilobytes. When a
  template nears the limit, split it into stacks by component.
- Do not commit credentials.

## Cross-service contracts

Environment variables, queue names, bucket names, and parameter names in task
definitions are consumed by the applications. When changing them, check
`applications/core/`, `applications/autojudge/`, and `applications/functions/`
(configuration and tests), the
Compose files in `development/` and `regression/`, and the
[documentation](../README.md#documentation). When changing telemetry (the ADOT collector,
the CloudWatch agent, X-Ray, CloudWatch, or CloudWatch RUM), follow the root [AGENTS.md](../AGENTS.md) and
update the telemetry documentation.

## Validation

Run from the repository root. These are the checks of
`.github/workflows/check-infrastructure.yaml` and, for `deployment/production/`,
`.github/workflows/check-deployment.yaml` (which also checks the Packer template, see
[deployment/AGENTS.md](../deployment/AGENTS.md)); they need no AWS credentials:

```bash
cfn-lint infrastructure/production/stacks/*.yaml deployment/production/stacks/*.yaml
shellcheck -x infrastructure/production/scripts/*.sh deployment/production/scripts/*.sh
wc -c infrastructure/production/stacks/*.yaml deployment/production/stacks/*.yaml  # each at most 51,200 bytes
```

Do not run `deploy-stack.sh` or `destroy-all.sh`, or create, update, or delete stacks,
against production. `plan-stack.sh` only creates and deletes change sets; run it only if
the user provides AWS credentials and asks for it. Report checks you could not run.

For the Compose stacks, see the [developer guide](https://claude.ai/artifact/FsDd3aqoUUV1BgcewQQMD4) and
[test/regression/AGENTS.md](../test/regression/AGENTS.md); do not remove volumes without
checking whether their data is needed.
