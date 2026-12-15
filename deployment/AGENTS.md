# Deployment agent guide

This file applies to `deployment/` and everything below it. It covers how a release is
built and run on the production infrastructure; the infrastructure itself, the stack
tooling, and the conventions shared by every template are in
[infrastructure/AGENTS.md](../infrastructure/AGENTS.md), which also applies here.

## Layout

- `production/stacks/<NN>-<name>.yaml`: the deployment stacks, deployed as
  `forseti-production-deployment-<NN>-<name>` and named `deployment-<NN>-<name>` in the
  scripts: `01-core` (the Core Fargate task definition, with the Flyway migration and
  ADOT containers, its ECS service on the Fargate cluster of `10-core` in the private
  subnets, and its CPU scaling), `02-autojudge` (the Autojudge Auto Scaling group on the release AMI, its
  capacity provider on the cluster of `11-autojudge`, the task definition, the ECS
  service, and its scaling on the submission queue), and `03-functions` (the Lambda
  functions, a version of each one published by every deployment, and their `live`
  alias).
- `production/packer/autojudge.pkr.hcl`: builds the Autojudge AMI with the sandbox images
  from `applications/autojudge/sandboxes/`, tagged with the release version, and the
  CloudWatch agent, which the launch template of `02-autojudge` starts at boot.
- `production/images/core_migration.Dockerfile`: the Flyway migration image.
- `production/scripts/`: `parameters.sh` (reads the SSM parameters the infrastructure
  publishes, and lists the ones the deployment needs), `check-ready.sh` (every one of
  them exists), `export-parameters.sh` (exports the ones the
  webapp needs as `INFRA_<NAME>`), `build-images.sh`, `build-ami.sh`, and
  `cleanup-amis.sh`. They use the stack tooling of `infrastructure/production/scripts/`,
  which deploys and rolls back the deployment stacks like the infrastructure stacks.

The deployment stacks take the release (`AppVersion`, `AutojudgeAmiId`, `DeploymentId`)
and read the infrastructure only from the `forseti-production-infrastructure-*` SSM
parameters, the defaults of their `AWS::SSM::Parameter::Value<...>` parameters; they
never read an infrastructure output, and nothing in the infrastructure reads their
outputs. See "How the infrastructure and the deployment meet" in
[infrastructure/AGENTS.md](../infrastructure/AGENTS.md) for the contract and the names
and aliases they share.

## How a release is deployed

`.github/workflows/deploy-production.yaml` (**Deploy Production**) runs only manually,
with an optional `release` input (a tag; empty for the latest release); publishing a
release does not deploy it. It deploys the infrastructure first (its `infrastructure`
job, see [infrastructure/AGENTS.md](../infrastructure/AGENTS.md)), so it creates
production from nothing as well as it updates a running one. The release tag becomes
the `AppVersion` parameter and the tag of every image and sandbox image. The release
jobs are:

1. `prepare`: resolves the release, with the GitHub token only.
2. `build-ami` (as soon as `prepare` is done, in parallel with `infrastructure`, since
   Packer uses the default VPC) builds the Autojudge AMI with Packer, and `build-images`
   (after `infrastructure`, which creates the ECR repositories) builds and pushes the
   Core, Autojudge, migration, and functions images (ECR tags are immutable, so an image
   whose release tag already exists is not built again).
3. `deploy`: runs `check-ready.sh`, which fails unless the infrastructure published
   every SSM parameter the deployment reads, then deploys `deployment-01-core`, `deployment-02-autojudge`, and
   `deployment-03-functions` (the Core task runs the Flyway migration container before
   Core starts, and the service starts every new Core task before it stops an old one; Autojudge tasks only run on hosts with the new `AutojudgeAmiId`, a
   `memberOf` placement constraint, so the capacity provider launches new hosts and scales
   in the old, empty ones; each function gets a new version and its `live` alias moves to
   it), builds the webapp with the infrastructure parameters (`export-parameters.sh`) and
   uploads it to S3 and CloudFront, and
   finally deregisters the Autojudge AMIs that are no longer used. The AMI cleanup runs
   last, so a rollback can still use the previous AMI, and only warns when it fails.

The `deploy` job rolls back its stacks on failure, as described in
[infrastructure/AGENTS.md](../infrastructure/AGENTS.md). In addition to what that
rollback never restores:

- The Flyway migration runs when the new Core task starts, and its database changes are
  not reversed, so the previous release must remain compatible with the new schema.
- Images and the Autojudge AMI stay in ECR and EC2.
- The webapp is synced directly to S3 (including deletion of non-asset files), so a
  failure during or after the upload leaves the new webapp files, served by the
  restored stacks.
- Core and Autojudge ECS services do not enable the deployment circuit breaker with
  rollback.

The `deploy` job switches all traffic to the release at once: the Core and Autojudge
services roll their tasks, and each `live` alias moves to the new version. There is no
canary or blue/green rollout.

There is no rollback workflow. To roll back to the previous release, run **Deploy
Production** with its tag as `release`. Database migrations are not reverted, so the
previous version must remain compatible with the current schema.

The capacity parameters of the deployment stacks (`CoreMinCount`, `CoreMaxCount`,
`AutojudgeMinCount`, `AutojudgeMaxCount`) belong to the scale workflows (`scale.sh`):
their template defaults are the idle capacity of a fresh deploy, and later deploys keep
the values the scale workflows set. Do not pass them as `CFN_*` in the deploy workflow.

## Conventions

- Follow the conventions of [infrastructure/AGENTS.md](../infrastructure/AGENTS.md).
- Put here what changes with each release, or what must be replaced to roll out a
  release (task definitions, services, hosts on a release AMI, function code and
  versions); put everything else in the infrastructure. A deployment stack may only
  take parameters from the infrastructure SSM parameters (as
  `AWS::SSM::Parameter::Value<...>` with the parameter name as default), from the
  defaults of its template, or from the release (`CFN_AppVersion`, `CFN_AutojudgeAmiId`,
  `CFN_DeploymentId`).
- When adding a deployment stack, add it to `deployment_stacks` in
  `infrastructure/production/scripts/common.sh` and to the `deploy` job.
- Do not commit `manifest.json` (Packer output).

## Validation

`.github/workflows/check-deployment.yaml` runs these checks on pull requests that change
`deployment/production/` or the stack tooling it uses; run them from the repository root.
They need no AWS credentials:

```bash
cfn-lint deployment/production/stacks/*.yaml
shellcheck -x deployment/production/scripts/*.sh
wc -c deployment/production/stacks/*.yaml  # each at most 51,200 bytes
(cd deployment/production/packer && packer fmt -check . && packer init . && packer validate -var app_version=check .)
```

Do not run `build-images.sh`, `build-ami.sh`, or
`cleanup-amis.sh`, or deploy the deployment stacks, against production.
