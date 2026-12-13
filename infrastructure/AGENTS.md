# Infrastructure agent guide

This file applies to `infrastructure/` and everything below it.

## Layout

- `production/`: CloudFormation definition of the AWS production environment.
  - `stacks/<NN>-<name>.yaml`: one template per stack, deployed as the stack
    `forseti-production-<NN>-<name>`: `01-params` (Secrets Manager passwords, the cache
    AUTH token, and the CloudFront origin secret), `02-domain` (wildcard ACM certificate,
    in `us-east-1`), `03-firewall` (AWS WAF web ACL of the Core distribution, in
    `us-east-1`), `04-network` (VPC, two public and two private subnets, NAT instance, S3
    gateway endpoint), `05-security` (security groups and the permissions boundary ARN),
    `06-repositories`, `07-storage` (buckets, RDS, ElastiCache, DNS
    records), `08-messaging`, `09-telemetry` (ADOT collector configuration and policy,
    CloudWatch RUM), `10-core` (Core behind an ALB and CloudFront, its Auto Scaling group
    and ECS capacity provider), `11-autojudge` (Autojudge, its Auto Scaling group, ECS
    capacity provider, and queue-based scaling), `12-webapp` (the webapp CloudFront
    distribution), `13-functions` (the
    Lambda functions of `applications/functions/` and the EventBridge Scheduler
    schedules of the scheduled ones), `14-alarms` (alerts SNS topic and CloudWatch alarms), and `15-audit`
    (CloudTrail, GuardDuty, IAM Access Analyzer, cost budget).
  - `scripts/`: `common.sh` (stack list, names, regions, parameter resolution),
    `deploy-stack.sh`, `rollback.sh`, `plan-stack.sh`, `destroy-all.sh`, `cleanup-amis.sh`,
    `pause.sh`, and `resume.sh`.
  - `packer/autojudge.pkr.hcl`: builds the Autojudge AMI with the sandbox images from
    `applications/autojudge/sandboxes/`.
  - `images/core_migration.Dockerfile`: the Flyway migration image.
  - `deploy-policy.json` and `plan-policy.json`: IAM policies of the GitHub Actions users.
  - `permissions-boundary.json`: the `forseti-permissions-boundary` policy, created by
    hand, that every stack role must carry; the deploy policy only lets the deploy user
    create and change roles that have it.
- `development/`: telemetry-free Docker Compose stack for local development (Floci
  emulates AWS; its CloudFormation template also defines the scheduled functions as
  Lambda functions on the `forseti-functions` image, unscheduled).
- `regression/`: telemetry-free Docker Compose stack used by `test/regression/`.
- [README.md](README.md): required steps before the first production deploy.

## How stacks are wired

A stack consumes the outputs of the previous ones through parameters with the same
names: an output `CoreImage` of `06-repositories` fills the `CoreImage` parameter of
`10-core`. `deploy-stack.sh` resolves each parameter a template declares from
the `CFN_<name>` environment variable, or else from the outputs of the deployed
`forseti-production-*` stacks (in `us-east-2` and `us-east-1`); parameters with neither
keep their template default. Values no stack outputs come from the workflow:
`CFN_DomainName`, `CFN_HostedZoneId` (looked up in Route 53),
`CFN_CloudFrontPrefixListId` (the `com.amazonaws.global.cloudfront.origin-facing`
managed prefix list, looked up in EC2), `CFN_AppVersion` (the release tag),
`CFN_AutojudgeAmiId` (built by Packer), and `CFN_AlertEmail` (the `ALERT_EMAIL`
GitHub variable). After a deploy the script
exports the stack outputs as `CFN_<output name>` for the later workflow steps.

## How production is deployed

`.github/workflows/deploy-production.yaml` runs when a GitHub release is published,
or manually via `workflow_dispatch` for the latest release. The release tag becomes the
`AppVersion` parameter and the tag of every image and sandbox image. It runs, in order:

1. Deploy `01-params`, `02-domain`, `03-firewall`, `04-network`, `05-security`, and
   `06-repositories`.
2. Build and push the Core, Autojudge, migration, and functions images. ECR tags are immutable, so
   an image whose release tag already exists is not built again.
3. Build the Autojudge AMI with Packer and pass its ID as `AutojudgeAmiId`.
4. Deploy `07-storage`, `08-messaging`, `09-telemetry`, `10-core`, `11-autojudge`,
   `12-webapp`, `13-functions`, `14-alarms`, and `15-audit`. The Core task runs the Flyway migration container before Core starts.
5. Start an instance refresh of the Core Auto Scaling group, which replaces only hosts
   whose launch template version (the ECS-optimized AMI) is outdated. Autojudge tasks
   only run on hosts with the new `AutojudgeAmiId` (a `memberOf` placement constraint),
   so the capacity provider launches new hosts and scales in the old, empty ones.
6. Build the webapp with the stack outputs and upload it to S3 and CloudFront.
7. Deregister the Autojudge AMIs that are no longer used. This runs last, so a
   rollback can still use the previous AMI, and only warns when it fails.

`.github/workflows/plan-production.yaml` runs `plan-stack.sh` for every stack on each
push to `main`: it creates a change set, prints its changes, and deletes it.

### Failure and rollback behavior

Before changing a stack, `deploy-stack.sh` saves its deployed template and parameter
values under `$RUNNER_TEMP/forseti-rollback/`. When a step fails or the run is
cancelled, the last step runs `rollback.sh`, which updates every stack deployed in
the run back to its saved template and parameters, in the reverse order of the deploy:

- It first waits for a stack that is still being changed (a cancelled run leaves its
  last update running) and continues the rollback of a stack in
  `UPDATE_ROLLBACK_FAILED`. The stack whose update failed was already rolled back by
  CloudFormation, so restoring it changes nothing.
- Stacks the run created (including a `ROLLBACK_COMPLETE` stack, which
  `deploy-stack.sh` deletes and creates again) are left in place; the next run updates
  them, or deletes and creates again the ones whose creation failed.
- A stack that cannot be restored does not stop the others; the step lists the stacks
  to correct by hand and fails.

Only CloudFormation stacks are restored. In particular:

- The Flyway migration runs when the new Core task starts, and its database changes are
  not reversed, so the previous release must remain compatible with the new schema.
- Images and the Autojudge AMI stay in ECR and EC2. Core hosts already replaced by the
  instance refresh keep running; the restored launch template applies to the next
  refresh.
- The webapp is synced directly to S3 (including deletion of non-asset files), so a
  failure during or after the upload leaves the new webapp files, served by the
  restored stacks.
- Core and Autojudge ECS services do not enable the deployment circuit breaker with
  rollback.

Keep `deploy-stack.sh` as the only way the workflow changes a stack, so every change
is saved for the rollback, and keep steps after the stack deploys that must not roll
back a complete deploy (like the AMI cleanup and the instance refresh) non-fatal.
Re-running the release does not restore anything from a previous attempt.

There is no rollback workflow. To roll back to the previous release, delete the latest
GitHub release by hand (keeping its tag) and run the deploy workflow manually
(`workflow_dispatch`), which deploys whatever is now the latest release. Database migrations are not reverted, so the previous version
must remain compatible with the current schema.

Never add steps that need a human or a local file; the workflow is the only deploy path.

`.github/workflows/destroy-production.yaml` (manual, with a typed confirmation) runs
`production/scripts/destroy-all.sh`, which deletes the stacks in reverse order,
removes the scale-in protection of the Auto Scaling group hosts and empties the buckets
and ECR repositories first, and deregisters the Packer AMIs.

`.github/workflows/pause-production.yaml` (manual, with a typed confirmation, plus a
daily run that only acts while paused) runs `production/scripts/pause.sh`: it sets
`CoreMinCount` of `10-core` and `AutojudgeMinCount` of `11-autojudge` to `0` with
`update-stack --use-previous-template` (after disabling the actions of the `14-alarms`
alarms), then disables the schedules of `13-functions` (`FunctionsScheduleGroupName`) and stops
the database and the NAT instance.
Production is paused while `CoreMinCount` is `0`; the deploy workflow refuses to run
then. `.github/workflows/resume-production.yaml` runs `production/scripts/resume.sh`,
which starts them again, enables the schedules, restores the counts, and enables the
alarm actions. When adding a resource that can be
stopped, stop it in `pause.sh` and start it in `resume.sh`. When adding a component or
a resource whose failure needs attention (a queue, a data store, a function), add its
alarms to `14-alarms`, notifying `AlertsTopic` on ALARM and OK. When
adding a stack, add it to `stacks` in `common.sh` and to the deploy and plan workflows;
when it is not deployed in `AWS_REGION`, update `stack_region`. When adding a bucket or
repository that can hold data, empty it in `destroy-all.sh`.

## Conventions

- Every template takes `AppName` and `Environment` (defaults `forseti` and
  `production`). Resource names are `<AppName>-<Environment>-<component>-<resource>`,
  for example `forseti-production-core-instance-role`. ECR repositories omit the
  environment (`forseti-<image>`) because they are shared by the stack.
- Set the `Name` tag to the resource name.
- Pass values between stacks through outputs and parameters with the same name; do not
  use `Fn::ImportValue`, so a stack can be replaced without unexporting its values.
- Every parameter and output has a `Description`. Keep outputs in sync with what the
  workflows read (`CoreImage`, `CoreMigrationImage`, `AutojudgeImage`, `CoreEndpoint`,
  `WebappEndpoint`, `FunctionsImage`, `WebappBucketName`, `WebappCloudfrontDistributionId`,
  `RumAppMonitorId`, `RumIdentityPoolId`, `CoreDBDomain`, `CoreCacheDomain`,
  `CoreAutoScalingGroupName`, and, in `destroy-all.sh`, `AutojudgeAutoScalingGroupName`,
  `CoreDBInstanceIdentifier`, `TrailName`, `TrailBucketName`, and, in `common.sh`,
  `FunctionsScheduleGroupName`) and with the
  parameters of the later stacks.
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
  ALB the CloudFront address, so the core task sets `TRUSTED_PROXY_COUNT` to 2. Keep it in
  step with the number of proxies in front of Core, and keep the ALB's
  `X-Forwarded-For` processing mode at `append`.
- Rate limits are AWS WAF rules in `03-firewall`, not application code.
- Resources with a fixed physical name cannot be replaced by CloudFormation: when a
  change requires replacement (for example a new subnet group for RDS or ElastiCache,
  or an ECS service switching from a launch type to a capacity provider), rename them in
  the same change.
- Container images are tagged with `AppVersion`, never `latest`.
- Send container output to a CloudWatch log group of the component
  (`/ecs/<AppName>-<Environment>-<component>`, 7-day retention) with the `awslogs`
  driver. Lambda functions log to `/aws/lambda/<function name>`, also kept 7 days.
- Lambda functions use the functions image tagged `AppVersion`. Scheduled ones are
  invoked by EventBridge Scheduler (not EventBridge rules); manual ones, like
  `exportContest`, have no schedule. The core bucket's lifecycle rule expires their
  exports (`exports/`) after 7 days. See [applications/functions/AGENTS.md](../applications/functions/AGENTS.md)
  to add one.
- Keep templates under 51,200 bytes: `deploy-stack.sh` passes them inline, without an
  S3 bucket, and the check workflow fails above it. Keep the compact flow style
  (`- { Name: X, Value: Y }`); formatters that expand it can add kilobytes. When a
  template nears the limit, split it into stacks by component.
- Do not commit `manifest.json` (Packer output) or credentials.

## Cross-service contracts

Environment variables, queue names, bucket names, and parameter names in task
definitions are consumed by the applications. When changing them, check
`applications/core/`, `applications/autojudge/`, and `applications/functions/`
(configuration and tests), the
Compose files in `development/` and `regression/`, and the
[documentation](../README.md#documentation). When changing telemetry (the ADOT collector,
X-Ray, CloudWatch, or CloudWatch RUM), follow the root [AGENTS.md](../AGENTS.md) and
update the telemetry documentation.

## Validation

Run from `infrastructure/production`. These are the same checks as
`.github/workflows/check-infrastructure.yaml` and need no AWS credentials:

```bash
cfn-lint stacks/*.yaml
shellcheck -x scripts/*.sh
wc -c stacks/*.yaml  # each at most 51,200 bytes
```

Do not run `deploy-stack.sh` or `destroy-all.sh`, or create, update, or delete stacks,
against production. `plan-stack.sh` only creates and deletes change sets; run it only if
the user provides AWS credentials and asks for it. Report checks you could not run.

For the Compose stacks, see the [developer guide](https://claude.ai/artifact/FsDd3aqoUUV1BgcewQQMD4) and
[test/regression/AGENTS.md](../test/regression/AGENTS.md); do not remove volumes without
checking whether their data is needed.
