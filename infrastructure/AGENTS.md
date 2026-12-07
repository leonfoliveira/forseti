# Infrastructure agent guide

This file applies to `infrastructure/` and everything below it.

## Layout

- `production/`: Terraform root module for the AWS production stack. State lives in
  the S3 backend declared in `production/providers.tf`.
  - `main.tf`: wires the modules together; `variables.tf` and `outputs.tf` are the root
    inputs and outputs.
  - `modules/<name>/`: `main.tf`, `variables.tf`, and `output.tf` (singular) for each of
    `network`, `repositories`, `buckets`, `queues`, `secrets`, `database`, `cache`,
    `core`, `autojudge`, `telemetry`, and `webapp`.
  - `packer/autojudge.pkr.hcl`: builds the Autojudge AMI with the sandbox images from
    `applications/autojudge/sandboxes/`.
  - `images/`: Dockerfiles for the telemetry images (Alloy, Loki, Mimir, Tempo,
    Grafana). They copy their configuration from `images/volumes/`.
- `development/`: Docker Compose stack for local development (Floci emulates AWS).
- `regression/`: telemetry-free Docker Compose stack used by `test/regression/`.
- [README.md](README.md): required steps before the first production deploy.

## How production is deployed

`.github/workflows/deploy-production.yaml` runs when a GitHub release is published,
or manually via `workflow_dispatch` for the latest release. The release tag becomes `app_version` and the tag of every image and sandbox image.
It runs, in order:

1. `terraform apply -target=module.repositories` (ECR repositories).
2. Build and push the Core, Autojudge, migration, and telemetry images.
3. Build the Autojudge AMI with Packer and pass its ID as `autojudge_ami_id`.
4. Targeted apply of the Core cluster, host, and migration task, then run the
   Flyway migration as a one-off ECS task.
5. Full `terraform apply -auto-approve`.
6. Build the webapp with the Terraform outputs and upload it to S3 and CloudFront.

### Failure and rollback behavior

The workflow has no automatic rollback or compensating steps. GitHub Actions skips
later steps after a failure, but earlier changes persist; Terraform can also have
successfully applied some resources before an apply fails. In particular:

- The Flyway task runs before the full infrastructure apply, and its database changes
  are not automatically reversed if it or a later step fails.
- Core and Autojudge ECS services do not enable the deployment circuit breaker with
  rollback.
- The webapp is synced directly to S3 (including deletion of non-asset files), so a
  failed upload is not an atomic switch back to the previous release.

Treat a failed run as potentially partially deployed. Inspect the failed step and
production state, then recover or correct the affected resources manually before
retrying. Re-running the release does not roll back the previous attempt.

To roll back to the previous release, run `.github/workflows/rollback-production.yaml`
manually with the latest release tag as confirmation. It deletes that GitHub release
(keeping the tag) and calls the deploy workflow (`workflow_call`), which deploys whatever
is now the latest release. Database migrations are not reverted, so the previous version
must remain compatible with the current schema.

Never add steps that need a human or a local file; the workflow is the only deploy path.

`.github/workflows/destroy-production.yaml` (manual, with a typed confirmation) runs
`production/scripts/destroy-all.sh`, which destroys the stacks in reverse order, empties
the buckets and ECR repositories first, and deregisters the Packer AMIs. When adding a
stack, add it to the `stacks` list in both `destroy-all.sh` and the deploy workflow; when
adding a bucket or repository that can hold data, empty it in `destroy-all.sh`.

## Conventions

- Every module takes `app_name` and `environment` (plus `aws_region` when needed) and
  defines `local.identifier`. Resource names are
  `<app_name>-<environment>-<component>-<resource>`, for example
  `forseti-production-core-instance-role`. ECR repositories omit the environment
  (`forseti-<image>`) because they are shared by the stack.
- Set the `Name` tag to the resource name.
- Pass values between modules through outputs, wired in `production/main.tf`.
  Do not reference one module's resources from another.
- Every variable and output has a `description`. Keep root outputs in sync with what the
  workflow reads (`repository_urls`, `core_cluster_name`,
  `core_migration_task_definition_arn`, `core_migration_log_group_name`,
  `webapp_domain_name`, `webapp_bucket_name`, `webapp_distribution_id`).
- Use SSM Parameter Store `SecureString` for secrets and inject them into tasks with ECS
  `secrets`. Never put secret values in `environment`, outputs, workflows, or docs.
- Scope IAM actions and resources as narrowly as the service allows.
- Workloads run on ECS with the EC2 launch type in public subnets, with no NAT gateway
  and no Fargate. Keep new resources small and cost-aware.
- Container images are tagged with `app_version`, never `latest`.
- Send container output to a CloudWatch log group of the module (`/ecs/<identifier>`,
  7-day retention) with the `awslogs` driver.
- Pin provider versions in `providers.tf` and commit `.terraform.lock.hcl`.
- Do not commit state, plans, `.terraform/`, `manifest.json`, or credentials
  (`infrastructure/.gitignore` covers state, plans, and `.terraform/`).

## Cross-service contracts

Environment variables, queue names, bucket names, and parameter names in task
definitions are consumed by the applications. When changing them, check
`applications/core/` and `applications/autojudge/` (configuration and tests), the
Compose files in `development/` and `regression/`, and the
[documentation](../documentation/AGENTS.md). When changing telemetry (Alloy, Loki, Mimir,
Tempo, Grafana, or Faro), follow the root [AGENTS.md](../AGENTS.md) and update the
telemetry documentation.

## Validation

Run from `infrastructure/production`. These are the same checks as
`.github/workflows/check-infrastructure.yaml` and need no AWS credentials:

```bash
terraform fmt -check -recursive
terraform init -backend=false -input=false
terraform validate
```

Use `terraform fmt -recursive` to fix formatting. Do not run `terraform apply` or
`terraform destroy` against production, and never run `terraform init` without
`-backend=false` unless the user provides the AWS credentials and asks for it. Report
checks you could not run.

For the Compose stacks, see [developers.md](../documentation/docs/developers.md) and
[test/regression/AGENTS.md](../test/regression/AGENTS.md); do not remove volumes without
checking whether their data is needed.
