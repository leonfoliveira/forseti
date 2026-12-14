# Infrastructure agent guide

This file applies to `infrastructure/` and everything below it.

## Layout

- `production/`: the AWS CDK app (TypeScript) that defines the AWS production
  environment; see its [AGENTS.md](production/AGENTS.md). It deploys two
  CloudFormation stacks:
  - `forseti-production-edge`, in `us-east-1`: the wildcard ACM certificate and the AWS
    WAF web ACL of the Core distribution, which CloudFront only accepts from that region.
  - `forseti-production`, in `us-east-2`: everything else, as one construct per
    component in `lib/components/`: `Params` (Secrets Manager passwords, the cache AUTH
    token, and the CloudFront origin secret), `Network` (VPC, two public and two private
    subnets, NAT instance, S3 gateway endpoint), `Security` (security groups),
    `Storage` (buckets, RDS, ElastiCache, DNS records), `Messaging`, `Telemetry` (ADOT
    collector configuration and policy, CloudWatch RUM), `Core` (Core behind an ALB and
    CloudFront, its Auto Scaling group and ECS capacity provider), `Autojudge`
    (Autojudge, its Auto Scaling group, ECS capacity provider, and queue-based scaling),
    `Webapp` (the webapp CloudFront distribution), `Functions` (the Lambda functions of
    `applications/functions/` and the EventBridge Scheduler schedules of the scheduled
    ones), `Alarms` (alerts SNS topic and CloudWatch alarms), and `Audit` (CloudTrail,
    GuardDuty, IAM Access Analyzer, cost budget).

  Besides the CDK app (`bin/`, `lib/`, `test/`, `cdk.json`), it holds what the deploy
  uses around it:
  - `scripts/`: `common.sh` (stack names, regions, CDK context lookups), `deploy.sh`,
    `plan.sh`, `pause.sh`, `resume.sh`, `destroy-all.sh`, `cleanup-amis.sh`, and
    `cleanup-images.sh`.
  - `packer/autojudge.pkr.hcl`: builds the Autojudge AMI with the sandbox images from
    `applications/autojudge/sandboxes/`.
  - `images/core_migration.Dockerfile`: the Flyway migration image, built by the CDK app
    with the migrations folder as the named build context `migration`.
  - `policies/`: the IAM policies created by hand.
    - `deploy-policy.json`: the policy of the GitHub Actions deploy user, which is also
      the execution policy of the CDK bootstrap (what CloudFormation may do).
    - `plan-policy.json`: the policy of the plan user.
    - `permissions-boundary.json`: the `forseti-permissions-boundary` policy that every
      stack role must carry; the deploy policy only allows creating and changing roles
      that have it.
- `development/`: telemetry-free Docker Compose stack for local development (Floci
  emulates AWS; its CloudFormation template also defines the scheduled functions as
  Lambda functions on the `forseti-functions` image, unscheduled).
- `regression/`: telemetry-free Docker Compose stack used by `test/regression/`.
- [README.md](README.md): required steps before the first production deploy.

## How the stacks are wired

Components receive each other's constructs as props. The main stack reads the
certificate and web ACL of the edge stack through weak references
(`Fn::GetStackOutput`, no exports), so CDK deploys the edge stack first. Settings live
in the CDK context (`production/cdk.json`, validated by
`production/lib/shared/config.ts`). `deploy.sh` and `plan.sh` pass the values no file
holds with `-c`: `hostedZoneId` (looked up in Route 53), `cloudFrontPrefixListId` (the
`com.amazonaws.global.cloudfront.origin-facing` managed prefix list, looked up in EC2),
`appVersion` (the release tag), `autojudgeAmiId` (built by Packer), and `alertEmail`
(the `ALERT_EMAIL` GitHub variable). After a deploy, `deploy.sh` exports the outputs of
`forseti-production` as `CFN_<output name>` for the later workflow steps.

`CoreMinCount` and `AutojudgeMinCount` are CloudFormation parameters, not settings:
`pause.sh` and `resume.sh` change them with the deployed template, and `cdk deploy` keeps
their deployed values.

The CDK app builds the Core, migration, Autojudge, and functions images (Docker image
assets) and `cdk deploy` pushes them to the repository of the CDK bootstrap,
`cdk-forseti-container-assets-<account>-<region>`, tagged with the hash of their sources:
an image whose sources did not change is not built again.

## How production is deployed

`.github/workflows/deploy-production.yaml` runs when a GitHub release is published,
or manually via `workflow_dispatch` for the latest release. The release tag becomes the
`appVersion` setting (the version the applications report) and the tag of the sandbox
images. It runs, in order:

1. Install the dependencies of the CDK app and the webapp, before anything changes in
   AWS.
2. Build the Autojudge AMI with Packer, in the default VPC, and pass its ID as
   `autojudgeAmiId`.
3. `deploy.sh`: `cdk deploy --all` builds and pushes the images whose sources changed,
   then deploys `forseti-production-edge` and `forseti-production`. The Core task runs
   the Flyway migration container before Core starts.
4. Start an instance refresh of the Core Auto Scaling group, which replaces only hosts
   whose launch template version (the ECS-optimized AMI) is outdated. Autojudge tasks
   only run on hosts with the new `autojudgeAmiId` (a `memberOf` placement constraint),
   so the capacity provider launches new hosts and scales in the old, empty ones.
5. Build the webapp with the stack outputs and upload it to S3 and CloudFront.
6. Delete the images no longer used by the deployed stack and the Autojudge AMIs no
   longer used. These run last and only warn when they fail.

`.github/workflows/plan-production.yaml` runs `plan.sh` on each push to `main`: a
`cdk diff` of the synthesized templates against the deployed ones, with the deployed
release and AMI, through the read-only CDK lookup role.

### Failure behavior

CloudFormation rolls back a stack whose deploy fails, and CDK deploys
`forseti-production` only after `forseti-production-edge` succeeded. Nothing else is
restored:

- When `forseti-production` fails, `forseti-production-edge` keeps its new version.
  Keep edge changes compatible with the previous main stack.
- A failure after the stacks are deployed (the webapp build or upload) leaves the new
  stacks in place; re-run the job.
- The Flyway migration runs when the new Core task starts, and its database changes are
  not reversed, so the previous release must remain compatible with the new schema.
- Images and AMIs stay in ECR and EC2 until the cleanup steps of a successful deploy.
- Core and Autojudge ECS services do not enable the deployment circuit breaker with
  rollback.

There is no rollback workflow. To roll back to the previous release, delete the latest
GitHub release by hand (keeping its tag) and run the deploy workflow manually
(`workflow_dispatch`), which deploys whatever is now the latest release. Its images are
built again if they were deleted. Database migrations are not reverted, so the previous
version must remain compatible with the current schema.

Keep `deploy.sh` as the only way the workflow changes the stacks, and keep steps after
it that must not fail a complete deploy (like the cleanups and the instance refresh)
non-fatal. Never add steps that need a human or a local file; the workflow is the only
deploy path.

`.github/workflows/destroy-production.yaml` (manual, with a typed confirmation) runs
`production/scripts/destroy-all.sh`, which deletes `forseti-production` and then
`forseti-production-edge`, after removing the scale-in protection of the Auto Scaling
group hosts, emptying the buckets, and turning off the database deletion protection,
and then deletes the images in the bootstrap repository and the Packer AMIs. The CDK
bootstrap stacks are kept.

`.github/workflows/pause-production.yaml` (manual, with a typed confirmation, plus a
daily run that only acts while paused) runs `production/scripts/pause.sh`: it disables
the actions of the alarms that notify the alerts topic, sets `CoreMinCount` and
`AutojudgeMinCount` to `0` with `update-stack --use-previous-template`, disables the
schedules of the functions (`FunctionsScheduleGroupName`), and stops the database and
the NAT instance. Production is paused while `CoreMinCount` is `0`; the deploy workflow
refuses to run then. `.github/workflows/resume-production.yaml` runs
`production/scripts/resume.sh`, which starts them again, enables the schedules, restores
the counts, and enables the alarm actions. When adding a resource that can be stopped,
stop it in `pause.sh` and start it in `resume.sh`. When adding a component or a resource
whose failure needs attention (a queue, a data store, a function), add its alarms to
`Alarms`, notifying the alerts topic on ALARM and OK. When adding a bucket that can hold
data, empty it in `destroy-all.sh`.

## Conventions

- Resource names are `<appName>-<environment>-<component>-<resource>` (settings,
  defaults `forseti` and `production`), for example
  `forseti-production-core-instance-role`.
- Set the `Name` tag to the resource name.
- Keep production in the two stacks: add a component to `forseti-production`, not a
  new stack. Do not use `Fn::ImportValue` or exports.
- Every parameter and output has a `Description`. Keep the outputs of
  `forseti-production` in sync with what the workflows and scripts read (`CoreEndpoint`,
  `WebappEndpoint`, `WebappBucketName`, `WebappCloudfrontDistributionId`,
  `RumAppMonitorId`, `RumIdentityPoolId`, `CoreAutoScalingGroupName`,
  `AutojudgeAutoScalingGroupName`, `CoreDBInstanceIdentifier`, `CoreBucketName`,
  `TrailName`, `FunctionsScheduleGroupName`, `NatInstanceId`, `AppVersion`, and
  `AutojudgeAmiId`).
- Use Secrets Manager for secrets and inject them into tasks with ECS `Secrets`. Never
  put secret values in `Environment`, outputs, workflows, or docs.
- Scope IAM actions and resources as narrowly as the service allows.
- Every IAM role is named `forseti-production-*` and carries the
  `forseti-permissions-boundary` (`ForsetiStack` applies it to every role); the CDK
  execution role cannot create it otherwise. When a resource type needs an action the
  deploy policy does not allow, add it to `production/policies/deploy-policy.json` and tell the user to
  update the policy in AWS by hand. When a role needs an action that `production/policies/permissions-boundary.json` does not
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
- Rate limits are AWS WAF rules in `Firewall` (the edge stack), not application code.
- Resources with a fixed physical name cannot be replaced by CloudFormation: when a
  change requires replacement (for example a new subnet group for RDS or ElastiCache,
  or an ECS service switching from a launch type to a capacity provider), rename them in
  the same change.
- Container images are Docker image assets of the CDK app, tagged with the hash of
  their sources, never `latest`.
- Send container output to a CloudWatch log group of the component
  (`/ecs/<AppName>-<Environment>-<component>`, 7-day retention) with the `awslogs`
  driver. Lambda functions log to `/aws/lambda/<function name>`, also kept 7 days.
- Lambda functions use the functions image, each with its own handler. Scheduled ones are
  invoked by EventBridge Scheduler (not EventBridge rules); manual ones, like
  `exportContest`, have no schedule. The core bucket's lifecycle rule expires their
  exports (`exports/`) after 7 days. See [applications/functions/AGENTS.md](../applications/functions/AGENTS.md)
  to add one.
- Do not commit `manifest.json` (Packer output), `cdk.out/`, or credentials.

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

These are the same checks as `.github/workflows/check-infrastructure.yaml` and need no
AWS credentials. From `infrastructure/production`:

```bash
npm ci
npm run build
npm test
npx cdk synth --quiet -c hostedZoneId=Z0123456789ABCDEFGHIJ \
  -c cloudFrontPrefixListId=pl-00000000 -c appVersion=v0.0.0 \
  -c autojudgeAmiId=ami-00000000000000000
cfn-lint --ignore-checks W3005 -- cdk.out/*.template.json
shellcheck -x scripts/*.sh
```

Do not run `deploy.sh`, `destroy-all.sh`, `pause.sh`, `resume.sh`, `cdk deploy`, or
`cdk destroy`, or create, update, or delete stacks, against production. `plan.sh` only
reads; run it only if the user provides AWS credentials and asks for it. Report checks
you could not run.

For the Compose stacks, see the [developer guide](https://claude.ai/artifact/FsDd3aqoUUV1BgcewQQMD4) and
[test/regression/AGENTS.md](../test/regression/AGENTS.md); do not remove volumes without
checking whether their data is needed.
