# Infrastructure agent guide

This file applies to `infrastructure/` and everything below it.

## Layout

- `production/`: CloudFormation definition of the AWS production environment.
  - `stacks/<NN>-<name>.yaml`: one template per stack, deployed as the stack
    `forseti-production-<NN>-<name>`: `01-params` (Secrets Manager passwords),
    `02-domain` (wildcard ACM certificate, in `us-east-1`), `02-network` (VPC, two
    public and two private subnets, NAT instance, S3 gateway endpoint), `03-security`,
    `04-repositories`, `05-storage` (buckets, RDS, ElastiCache, DNS
    records), `06-messaging`, `07-telemetry` (ADOT collector configuration and policy,
    CloudWatch RUM), and `08-applications` (Core behind an ALB, Autojudge, their Auto
    Scaling groups and ECS capacity providers, webapp).
  - `scripts/`: `common.sh` (stack list, names, regions, parameter resolution),
    `deploy-stack.sh`, `plan-stack.sh`, `destroy-all.sh`, and `cleanup-amis.sh`.
  - `packer/autojudge.pkr.hcl`: builds the Autojudge AMI with the sandbox images from
    `applications/autojudge/sandboxes/`.
  - `images/core_migration.Dockerfile`: the Flyway migration image.
  - `deploy-policy.json` and `plan-policy.json`: IAM policies of the GitHub Actions users.
- `development/`: telemetry-free Docker Compose stack for local development (Floci
  emulates AWS).
- `regression/`: telemetry-free Docker Compose stack used by `test/regression/`.
- [README.md](README.md): required steps before the first production deploy.

## How stacks are wired

A stack consumes the outputs of the previous ones through parameters with the same
names: an output `CoreImage` of `04-repositories` fills the `CoreImage` parameter of
`08-applications`. `deploy-stack.sh` resolves each parameter a template declares from
the `CFN_<name>` environment variable, or else from the outputs of the deployed
`forseti-production-*` stacks (in `us-east-2` and `us-east-1`); parameters with neither
keep their template default. Values no stack outputs come from the workflow:
`CFN_DomainName`, `CFN_HostedZoneId` (looked up in Route 53),
`CFN_CloudFrontPrefixListId` (the `com.amazonaws.global.cloudfront.origin-facing`
managed prefix list, looked up in EC2), `CFN_AppVersion` (the release tag), and
`CFN_AutojudgeAmiId` (built by Packer). After a deploy the script
exports the stack outputs as `CFN_<output name>` for the later workflow steps.

## How production is deployed

`.github/workflows/deploy-production.yaml` runs when a GitHub release is published,
or manually via `workflow_dispatch` for the latest release. The release tag becomes the
`AppVersion` parameter and the tag of every image and sandbox image. It runs, in order:

1. Deploy `01-params`, `02-domain`, `02-network`, `03-security`, and `04-repositories`.
2. Build and push the Core, Autojudge, and migration images.
3. Build the Autojudge AMI with Packer and pass its ID as `AutojudgeAmiId`.
4. Deploy `05-storage`, `06-messaging`, `07-telemetry`, and `08-applications`. The Core
   task runs the Flyway migration container before Core starts.
5. Start an instance refresh of the Core Auto Scaling group, which replaces only hosts
   whose launch template version (the ECS-optimized AMI) is outdated. Autojudge tasks
   only run on hosts with the new `AutojudgeAmiId` (a `memberOf` placement constraint),
   so the capacity provider launches new hosts and scales in the old, empty ones.
6. Deregister the Autojudge AMIs that are no longer used.
7. Build the webapp with the stack outputs and upload it to S3 and CloudFront.

`.github/workflows/plan-production.yaml` runs `plan-stack.sh` for every stack on each
push to `main`: it creates a change set, prints its changes, and deletes it.

### Failure and rollback behavior

The workflow has no automatic rollback across steps. GitHub Actions skips later steps
after a failure, but earlier changes persist. CloudFormation rolls back the stack whose
update failed, but not the stacks deployed before it. A stack whose creation failed
(`ROLLBACK_COMPLETE`) is deleted and created again by the next run. In particular:

- The Flyway migration runs when the new Core task starts, and its database changes are
  not reversed if Core or a later step fails.
- Core and Autojudge ECS services do not enable the deployment circuit breaker with
  rollback.
- The webapp is synced directly to S3 (including deletion of non-asset files), so a
  failed upload is not an atomic switch back to the previous release.

Treat a failed run as potentially partially deployed. Inspect the failed step, the
stack events, and production state, then recover or correct the affected resources
manually before retrying. Re-running the release does not roll back the previous
attempt.

To roll back to the previous release, run `.github/workflows/rollback-production.yaml`
manually with the latest release tag as confirmation. It deletes that GitHub release
(keeping the tag) and calls the deploy workflow (`workflow_call`), which deploys whatever
is now the latest release. Database migrations are not reverted, so the previous version
must remain compatible with the current schema.

Never add steps that need a human or a local file; the workflow is the only deploy path.

`.github/workflows/destroy-production.yaml` (manual, with a typed confirmation) runs
`production/scripts/destroy-all.sh`, which deletes the stacks in reverse order,
removes the scale-in protection of the Auto Scaling group hosts and empties the buckets
and ECR repositories first, and deregisters the Packer AMIs. When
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
  `WebappEndpoint`, `WebappBucketName`, `WebappCloudfrontDistributionId`,
  `RumAppMonitorId`, `RumIdentityPoolId`, `CoreDBDomain`, `CoreCacheDomain`,
  `CoreAutoScalingGroupName`, and, in `destroy-all.sh`, `AutojudgeAutoScalingGroupName`)
  and with the parameters of the later stacks.
- Use Secrets Manager for secrets and inject them into tasks with ECS `Secrets`. Never
  put secret values in `Environment`, outputs, workflows, or docs.
- Scope IAM actions and resources as narrowly as the service allows. Templates that
  name IAM resources need `CAPABILITY_NAMED_IAM`, which `deploy-stack.sh` grants.
- Only the core ALB and the NAT instance run in the public subnets. Core, Autojudge, the
  database, and the cache run in the private subnets, whose outbound traffic goes
  through the NAT instance (an EC2 instance, not a NAT gateway) and S3 traffic through the
  gateway endpoint. Core and Autojudge run on ECS with the EC2 launch type through
  capacity providers backed by Auto Scaling groups (one task per host), with no
  Fargate. Keep new resources small and cost-aware.
- The core ALB only accepts HTTP from CloudFront (the origin-facing prefix list), and
  the Core hosts only accept the ECS dynamic host ports (32768-65535) from the ALB.
- Resources with a fixed physical name cannot be replaced by CloudFormation: when a
  change requires replacement (for example a new subnet group for RDS or ElastiCache,
  or an ECS service switching from a launch type to a capacity provider), rename them in
  the same change.
- Container images are tagged with `AppVersion`, never `latest`.
- Send container output to a CloudWatch log group of the component
  (`/ecs/<AppName>-<Environment>-<component>`, 7-day retention) with the `awslogs`
  driver.
- Keep templates under 51,200 bytes: `deploy-stack.sh` passes them inline, without an
  S3 bucket.
- Do not commit `manifest.json` (Packer output) or credentials.

## Cross-service contracts

Environment variables, queue names, bucket names, and parameter names in task
definitions are consumed by the applications. When changing them, check
`applications/core/` and `applications/autojudge/` (configuration and tests), the
Compose files in `development/` and `regression/`, and the
[documentation](../documentation/AGENTS.md). When changing telemetry (the ADOT collector,
X-Ray, CloudWatch, or CloudWatch RUM), follow the root [AGENTS.md](../AGENTS.md) and
update the telemetry documentation.

## Validation

Run from `infrastructure/production`. These are the same checks as
`.github/workflows/check-infrastructure.yaml` and need no AWS credentials:

```bash
cfn-lint stacks/*.yaml
shellcheck -x scripts/*.sh
```

Do not run `deploy-stack.sh` or `destroy-all.sh`, or create, update, or delete stacks,
against production. `plan-stack.sh` only creates and deletes change sets; run it only if
the user provides AWS credentials and asks for it. Report checks you could not run.

For the Compose stacks, see [developers.md](../documentation/docs/developers.md) and
[test/regression/AGENTS.md](../test/regression/AGENTS.md); do not remove volumes without
checking whether their data is needed.
