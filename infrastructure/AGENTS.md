# Infrastructure agent guide

## Layout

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
- `modules/secrets/`: Terraform module for the generated Core root password in Secrets Manager.
- `modules/core/`: ECS Fargate Core service, HTTP ALB reachable only through the Core CloudFront distribution, S3 CORS and EventBridge Scheduler permissions.
- `modules/webapp/`: CloudFront distribution serving the private webapp bucket through origin access control, with an `index.html` fallback for client-side routes.
- `modules/autojudge/`: ECS EC2 Autojudge service on dedicated private hosts with Docker socket access and preloaded sandbox images.
- `production/`, `staging/`: Terraform root stacks for the AWS environments. Each one configures the AWS provider and calls the shared modules with its own CIDR ranges; keep environment differences in these roots and reusable resources in `modules/`.

## AWS (Terraform)

Run Terraform from the environment directory. Validate without AWS credentials:

```bash
cd infrastructure/staging
terraform fmt -recursive -check ..
terraform init -backend=false
terraform validate
```

State is local by default and is ignored by `infrastructure/.gitignore`; commit `.terraform.lock.hcl`. Only run `plan`/`apply` against an account after confirming the target environment.

The Core deployment requires `core_image`. The webapp CloudFront origin is
always allowed; list any other browser origins in `core_allowed_origins`.
Build the image from the current Core source. Terraform generates the root
password and stores it in Secrets Manager and in Terraform state; protect the
state as a secret and do not commit it. Apply Flyway migrations
manually from inside the VPC before starting or updating the service: the
database is private and the Core image does not run migrations. For initial
provisioning, set `core_desired_count` to zero, apply, migrate, then apply again
with the desired task count. ECS injects the RDS-managed credentials at task
startup; restart the Core tasks after the database secret rotates. Viewers
reach Core over HTTPS through its CloudFront distribution, which does not cache
and forwards to the ALB over HTTP with a generated `X-Origin-Verify` header; the
ALB only accepts CloudFront origin-facing addresses and rejects requests without
that header. Core sets secure `SameSite=None` cookies for its CloudFront
domain. OpenTelemetry is disabled.

Upload the built webapp (`applications/webapp/dist`) to the webapp bucket with
`VITE_API_URL` set to `https://` plus the `core_cloudfront_domain_name` output,
then invalidate the `webapp_cloudfront_distribution_id` distribution if needed;
`/index.html` and `/config.js` are not cached by CloudFront.

Autojudge requires `autojudge_image`, `autojudge_ami_id`, and
`autojudge_sandbox_version`. Use a custom x86_64 ECS-optimized AMI with Docker,
the ECS agent, and all four language sandbox images preloaded with that tag.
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
