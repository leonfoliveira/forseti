# Infrastructure agent guide

## Layout

- `README.md`: first-run setup for the AWS environments (state bucket, GitHub OIDC role, GitHub environment variables); keep it in sync with `.github/workflows/deploy.yaml`.
- `development/docker-compose.yaml`: local Floci, Flyway migration, core, autojudge and webapp services; Compose starts all of them together.
- `regression/docker-compose.yaml`: telemetry-free Floci, Flyway migration, core, autojudge and webapp services for regression tests; it reuses `development/volumes/floci/` and uses the same host ports as development, so do not run both together.
- `development/volumes/{alloy,grafana,loki,mimir,tempo}/`: configuration for the telemetry services; see `documentation/docs/telemetry.md`.
- `development/volumes/grafana/dashboards/`: provisioned Grafana dashboard JSON; the provider is `provisioning/dashboards/dashboards.yaml`.
- `development/volumes/floci/`: Floci CloudFormation and initialization assets.
- `modules/network/`: Terraform module for a VPC with two public subnets and two private subnets across two availability zones, an internet gateway and a NAT gateway in either public subnet.
- `modules/storage/`: Terraform module for private, encrypted S3 buckets for core, webapp and telemetry.
- `modules/database/`: Terraform module for a private PostgreSQL RDS instance using the private subnets.
- `modules/cache/`: Terraform module for a private, TLS-encrypted Redis replication group using the private subnets.
- `modules/queues/`: Terraform module for submission, judged-submission and auto-freeze SQS queues and their dead-letter queues.
- `modules/secrets/`: Terraform module for the generated Core root and Grafana admin passwords in Secrets Manager.
- `modules/core/`: ECS Fargate Core service, HTTP ALB reachable only through the Core CloudFront distribution, S3 CORS and EventBridge Scheduler permissions.
- `modules/webapp/`: CloudFront distribution serving the private webapp bucket through origin access control, with an `index.html` fallback for client-side routes.
- `modules/autojudge/`: ECS EC2 Autojudge service on dedicated private hosts with Docker socket access and preloaded sandbox images.
- `modules/registry/`: ECR repositories for the Core, Flyway migration, Autojudge and telemetry images.
- `modules/telemetry/`: ECS Fargate Loki, Mimir, Tempo, Alloy and Grafana with Cloud Map DNS (`<service>.<env>-forseti.internal`), storing data in the storage module's telemetry buckets; a CloudFront distribution and ALB expose Grafana and, at `/collect`, Alloy's Faro receiver.
- `telemetry/`: `Dockerfile` (one `--target` per service, built from `infrastructure/`) and the AWS configuration baked into the telemetry images; the Grafana image reuses the development dashboards and adds `telemetry/grafana/dashboards/`.
- `packer/autojudge.pkr.hcl`: Packer template that builds every sandbox image into the Autojudge AMI.
- `production/`, `staging/`: Terraform root stacks for the AWS environments. Each one configures the AWS provider and calls the shared modules with its own CIDR ranges; keep environment differences in these roots and reusable resources in `modules/`.

## AWS (Terraform)

Run Terraform from the environment directory. `.github/workflows/check-infrastructure.yaml` runs these checks, `packer validate`, builds and validates the telemetry images, and runs `actionlint` on the infrastructure workflows for pull requests. Validate without AWS credentials:

```bash
cd infrastructure/staging
terraform fmt -recursive -check ..
terraform init -backend=false
terraform validate
```

State lives in an S3 backend (`<env>/terraform.tfstate`, partial configuration): pass `-backend-config="bucket=..."` and `-backend-config="region=..."` to `terraform init` before `plan`/`apply`. Commit `.terraform.lock.hcl`; local state files stay ignored by `infrastructure/.gitignore`. Only run `plan`/`apply` against an account after confirming the target environment.

`.github/workflows/deploy.yaml` (called by `deploy-staging.yaml` with version `latest` and `deploy-production.yaml` with the release tag) applies `module.registry` and `module.network`, pushes the application and telemetry images to ECR, builds the AMI with Packer, applies the database and migration task, runs Flyway as a one-off Fargate task, applies the whole stack, then uploads the webapp. Keep targeted resources, outputs used by the workflow, and the GitHub environment variables documented in `documentation/docs/developers.md` in sync with it. Validate workflows with `actionlint` and the template with `packer validate` (pass all variables) after changes.

The Core deployment requires `core_image` and `core_migration_image`. The webapp CloudFront origin is
always allowed; list any other browser origins in `core_allowed_origins`.
Build them from the current Core source. Terraform generates the root
password and stores it in Secrets Manager and in Terraform state; protect the
state as a secret and do not commit it. The database is private and the Core
image does not run migrations: run the `<env>-forseti-core-migration-task` task
definition in the private subnets with the Core task security group before
updating the service, as the deploy workflow does. ECS injects the RDS-managed credentials at task
startup; restart the Core tasks after the database secret rotates. Viewers
reach Core over HTTPS through its CloudFront distribution, which does not cache
and forwards to the ALB over HTTP with a generated `X-Origin-Verify` header; the
ALB only accepts CloudFront origin-facing addresses and rejects requests without
that header. Core sets secure `SameSite=None` cookies for its CloudFront
domain. Core and Autojudge send OTLP to Alloy (`module.telemetry.otlp_endpoint`)
and also write console logs to CloudWatch (`core_log_group_name` and
`autojudge_log_group_name` outputs).

The telemetry configuration for AWS lives in `telemetry/` and differs from
`development/volumes/`: it stores data in S3 and reads environment-specific
values from the task environment (`-config.expand-env`, `sys.env`). Mimir's
expansion does not support `${VAR:-default}`. Single-instance rings advertise
`127.0.0.1` because Fargate tasks have no `eth0`. Keep labels, the Mimir
`promote_otel_resource_attributes` list and the Loki OTLP attributes in sync
with the development configuration. The Grafana admin password is generated
into Secrets Manager and injected as `GF_SECURITY_ADMIN_PASSWORD`.

The deploy workflow uploads the built webapp (`applications/webapp/dist`) to
the webapp bucket with `VITE_API_URL` set to `https://` plus the
`core_cloudfront_domain_name` output, then invalidates the
`webapp_cloudfront_distribution_id` distribution; `/index.html` and
`/config.js` are not cached by CloudFront.

Autojudge requires `autojudge_image`, `autojudge_ami_id`, and
`autojudge_sandbox_version`. `packer/autojudge.pkr.hcl` builds the custom x86_64 ECS-optimized AMI with Docker,
the ECS agent, and all four language sandbox images preloaded with that tag;
keep its root volume in sync with the launch template.
The service autoscales between `autojudge_min_count` (at least 1) and
`autojudge_max_count` tasks to keep `autojudge_desired_messages_by_replica`
submission-queue messages (visible plus in flight) per task; an ECS capacity
provider scales the hosts. Each task has a dedicated `m6i.large` host; do not share these hosts with Core
or other services because Docker socket access is equivalent to host root.
The host must retain the ECS-optimized AMI boot ordering (ECS starts after
cloud-init), use `/dev/xvda` as the root disk, and leave the default ECS cluster
unset. Boot verifies sandbox images before configuring cluster registration.
Rollouts may interrupt processing and SQS will redeliver unfinished work.

## Local development

From the repository root, select the Compose file before using Compose:

```bash
export COMPOSE_FILE=infrastructure/development/docker-compose.yaml
docker compose config --quiet
```

Services require Docker. The regression workflows also build the base and Python sandbox images; see `test/regression/AGENTS.md` and `.github/workflows/regression-test-branch.yaml`. Do not stop or delete shared containers or volumes without confirming ownership and impact.
