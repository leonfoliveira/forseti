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
    `forseti-production-<NN>-<name>`: `00-data` (what a teardown keeps: the core bucket,
    and the root and database password secrets), `01-params` (the cache AUTH token and
    the CloudFront origin secret), `02-domain` (wildcard ACM certificate,
    in `us-east-1`), `03-firewall` (AWS WAF web ACL of the Core distribution, in
    `us-east-1`), `04-network` (VPC, two public and two private subnets, a NAT gateway per
    availability zone, S3 gateway endpoint), `05-security` (security groups and the permissions boundary ARN),
    `06-repositories`, `07-storage` (the webapp bucket, the Aurora PostgreSQL Serverless v2
    cluster, restored from the snapshot of the last teardown, the ElastiCache replication
    group, DNS records), `08-messaging`, `09-telemetry` (ADOT collector configuration and policy,
    CloudWatch agent configuration and policy of the Autojudge hosts, CloudWatch RUM),
    `10-core` (the Core cluster on Fargate, the Core roles, ALB, and CloudFront),
    `11-autojudge` (the Autojudge cluster and roles), `12-webapp` (the webapp CloudFront
    distribution), `13-functions` (the roles and log groups of the Lambda functions of
    `applications/functions/`, and the EventBridge Scheduler schedules of the scheduled
    ones), `14-alarms` (alerts SNS topic and CloudWatch alarms, host CPU, memory and disk included), and `15-audit`
    (CloudTrail, GuardDuty, IAM Access Analyzer, cost budget).
  - `scripts/`: the stack tooling, shared with the deployment: `common.sh` (the
    infrastructure and deployment stack lists, names, regions, templates, parameter
    resolution), `deploy-stack.sh`, `rollback.sh`, `plan-stack.sh`,
    `resolve-inputs.sh` (hosted zone, CloudFront prefix list, and database snapshot),
    `scale.sh`, and `destroy-all.sh`.
  - `deploy-policy.json`: the IAM policy of the GitHub Actions user.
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
- `10-core` publishes the cluster, target group, roles, and log group that
  `deployment-01-core` uses (with the private subnets of `04-network` and the Core
  security group of `05-security`), and the name of the Core service, which
  `deployment-01-core` creates and `14-alarms` watches. `11-autojudge` does the same for
  `deployment-02-autojudge`, plus the name of the Autojudge Auto Scaling group, which
  `deployment-02-autojudge` creates and the host alarms of `14-alarms` and
  `destroy-all.sh` use.
- `13-functions` publishes the name, role, and log group of each function, and the alias
  (`live`) that its schedules invoke; `deployment-03-functions` creates the functions
  with those names and points the alias at the version it publishes.
- Nothing runs before the first release: the Core service (on Fargate) and the
  Autojudge hosts are created by the deployment stacks.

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
managed prefix list, looked up in EC2), `CFN_CoreDBSnapshotIdentifier` (see "Data kept
between contests"), and `CFN_AlertEmail` (the `ALERT_EMAIL` GitHub variable) for the
infrastructure; `CFN_AppVersion` (the release tag),
`CFN_AutojudgeAmiId` (built by Packer), and `CFN_DeploymentId` for the deployment.
After a deploy the script exports the stack outputs as `CFN_<output name>` for the later
workflow steps; `export-outputs.sh` exports those of every deployed stack.

## How the infrastructure is deployed

`.github/workflows/deploy-production.yaml` (**Deploy Production**, manual) deploys the
infrastructure and then a release (see [deployment/AGENTS.md](../deployment/AGENTS.md)).
Its `infrastructure` job checks out the branch the workflow runs on, then:

1. Resolves the hosted zone, the CloudFront prefix list, and the database snapshot
   (`resolve-inputs.sh`).
2. Deploys `infrastructure_stacks` of `common.sh` (`00-data` to `15-audit`), in order.

The release jobs read the infrastructure through `check-ready.sh`, which fails until
every SSM parameter they need exists. An infrastructure change must keep working with
the deployed release until the `deploy` job of the same run deploys it again.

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
failed release does not roll back the infrastructure, and the reverse.

Keep `deploy-stack.sh` as the only way the workflows change a stack, so every change
is saved for the rollback, and keep steps after the stack deploys that must not roll
back a complete deploy non-fatal.
Re-running a workflow does not restore anything from a previous attempt.

Never add steps that need a human or a local file; the workflows are the only deploy path.

## Operating production

Production exists only around contests (see "Running a contest" in
[README.md](README.md)). Besides Deploy Production, three manual workflows operate it;
keep these four as the only production workflows:

- `.github/workflows/scale-up-production.yaml` and `scale-down-production.yaml` run
  `production/scripts/scale.sh`, which sets the capacity parameters (`CoreMinCount`,
  `CoreMaxCount`, `AutojudgeMinCount`, `AutojudgeMaxCount`, `CoreDBMinCapacity`,
  `CoreDBMaxCapacity`, `CoreDBReaderEnabled`) with `update-stack
  --use-previous-template`. Their input defaults are the contest and the idle capacity;
  the template defaults are the idle capacity. `aws cloudformation deploy` keeps the
  value of every parameter it is not given, so later deploys keep the capacity: never
  pass these parameters as `CFN_*` in Deploy Production.
- `.github/workflows/destroy-production.yaml` (with a typed confirmation) runs
  `production/scripts/destroy-all.sh`, which deletes the deployment stacks and then the
  infrastructure stacks in reverse order, removes the scale-in protection of the
  Autojudge hosts, turns off the deletion protection of the Aurora cluster, empties the
  buckets and ECR repositories first, force-deletes the secrets of the deleted stacks
  (so the next deploy can create them again), and deregisters the Packer AMIs. By
  default (`--keep-data`) it keeps the data, as below; with `delete_data` it deletes
  `00-data` too.

### Data kept between contests

A teardown keeps:

- `00-data`: the core bucket and the root and database password secrets. Only data
  that must outlive a teardown goes there; it has no dependency on another stack.
- The final snapshot Aurora takes when `07-storage` is deleted (`DeletionPolicy:
  Snapshot`). `destroy-all.sh --keep-data` records the newest snapshot of the cluster
  `forseti-production-core-db-cluster` in the SSM parameter
  `forseti-production-data-core-db-snapshot-identifier` (outside any stack) and deletes
  all but the three newest. When `07-storage` does not exist, `resolve-inputs.sh` passes
  that snapshot as `CoreDBSnapshotIdentifier`, and the cluster is restored from it with
  the database password of `00-data`. A deployed `07-storage` keeps the value it was
  created with: CloudFormation replaces the cluster with an empty one when
  `SnapshotIdentifier` changes, so never set `CFN_CoreDBSnapshotIdentifier` by hand.

Everything else is created again on every deploy: logs, the cache, images, AMIs, and
the regenerated secrets of `01-params`. When adding data that must survive a teardown,
put it in `00-data` (or, for a data store, restore it from a snapshot like the database).

When adding a component or a resource whose failure needs attention (a queue, a data
store, a function), add its alarms to `14-alarms`, notifying `AlertsTopic` on ALARM and
OK. When adding an infrastructure stack, add it to `infrastructure_stacks` in
`common.sh` (Deploy Production deploys that list); when it is not deployed in
`AWS_REGION`, update `stack_region`. When adding capacity that changes around a
contest, add it to `scale.sh` and both scale workflows. When adding a bucket or repository that can hold data, empty it in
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
  in sync with what the infrastructure scripts read (`AutojudgeAutoScalingGroupName`,
  `CoreDBClusterIdentifier`, the image repositories, `CoreBucketName`,
  `WebappBucketName`, `TrailName`, `TrailBucketName` in `destroy-all.sh`) and with the parameters of the later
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
- Production is sized for contests of up to 500 members and must survive the loss of
  one availability zone: keep at least two of everything that serves requests (Core
  tasks, database instances, cache nodes, NAT gateways) in different zones. See "Sizing
  and cost" in [README.md](README.md), and update it when a default changes.
- Only the core ALB and the NAT gateways run in the public subnets. Core, Autojudge,
  the database, and the cache run in the private subnets; each private subnet sends its
  outbound traffic through the NAT gateway of its zone and S3 traffic through the
  gateway endpoint. The scheduled functions run in the private subnets too, with
  the `functions-sg` security group (HTTPS out, PostgreSQL to the database).
- Core runs on ECS Fargate (on-demand, `awsvpc` networking, so its containers reach
  each other on `localhost`). Autojudge runs on ECS with the EC2 launch type through a
  capacity provider backed by an Auto Scaling group (one task per host), because it
  starts the sandbox containers through the host's Docker socket, which Fargate does
  not allow.
- The database is an Aurora PostgreSQL Serverless v2 cluster; the deployment and the
  functions use its writer endpoint. The cache is a Redis replication group with a
  replica and automatic failover, not cluster mode and not ElastiCache Serverless:
  Core uses Redis pub/sub to fan out SSE events between its tasks.
- The core ALB only accepts HTTP from CloudFront (the origin-facing prefix list) and
  only forwards requests with the `X-Origin-Verify` header the Core distribution adds;
  `/actuator` paths are not served through it, except `/actuator/health` (used by the
  README status badge). The Core tasks only accept their container port (8080) from the
  ALB, whose target group registers them by IP. Core and Autojudge egress is limited to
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
- The Autojudge hosts run the CloudWatch agent with the configuration of
  `09-telemetry` (`CloudWatchAgentConfigParameterName`), started by the launch template
  user data after the ECS configuration, so an agent failure never keeps a host out of
  its cluster. The Packer AMI includes it.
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
