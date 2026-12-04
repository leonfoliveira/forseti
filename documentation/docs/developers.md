# Developer and contributor guide

## Repository map

| Path | Purpose |
| --- | --- |
| `applications/core/` | Kotlin/Spring Boot API, domain logic, and workers. |
| `applications/autojudge/` | Python worker and Docker/Isolate sandboxes. |
| `applications/webapp/` | React/TypeScript frontend. |
| `infrastructure/` | Development Compose and AWS Terraform stacks. |
| `test/api/` | Bruno HTTP request collection. |
| `test/regression/` | Playwright end-to-end contest workflow. |
| `documentation/` | This MkDocs site. |

Area-specific development notes are available in the
[repository](https://github.com/leonfoliveira/forseti). For system interactions,
see [Architecture](architecture.md) and [Database](database.md).

## Prerequisites

Use Java 21 for core, Python 3.12 for autojudge, Node.js 26 for webapp and
regression tests, and Docker with Compose and Buildx for the development
environment. Dependencies for each application are managed in its own
directory.

## Run the development stack

From the repository root, select the development Compose file:

```bash
export COMPOSE_FILE=infrastructure/development/docker-compose.yaml
docker compose config --quiet
docker compose build
```

For Python submission judging, build the base and Python sandbox images before
starting the stack:

```bash
(
  cd applications/autojudge/sandboxes
  docker buildx build --load -t forseti-sb-base:latest -f base.Dockerfile .
  docker buildx build --load -t forseti-sb-python312:latest -f python312.Dockerfile .
)
docker compose up -d --wait --wait-timeout 180
docker compose ps -a
```

The webapp is available at `http://localhost:3000`, and core at
`http://localhost:8080`. The development stack uses Floci to emulate AWS
services and runs the Flyway migration service. Other languages need their
corresponding sandbox images from `applications/autojudge/sandboxes/`.

To inspect a problem, use `docker compose logs <service>`. When finished, use
`docker compose down` from the same configured shell only if the stack is not
shared with others. This preserves volumes. Never remove volumes without
checking whether their data is needed.

## AWS deployment pipeline

`.github/workflows/deploy-staging.yaml` deploys staging on every push to `main`,
and `.github/workflows/deploy-production.yaml` deploys production when a
release is published (after the regression test check) and then publishes this
documentation. Both call `.github/workflows/deploy.yaml`, which:

1. Applies the ECR repositories and the network (`-target=module.registry
   -target=module.network`).
2. Builds the Core, Flyway migration (`applications/core/migration.Dockerfile`)
   and Autojudge images and pushes them to `<env>-forseti-core-repository`,
   `<env>-forseti-migration-repository` and
   `<env>-forseti-autojudge-repository`, and the Loki, Mimir, Tempo, Alloy and
   Grafana images (`infrastructure/telemetry/Dockerfile`) to
   `<env>-forseti-<service>-repository`. Production uses the
   release tag (repositories are immutable, so a retried release reuses its
   images); staging uses `latest`. Terraform receives digest references so a
   repushed `latest` still rolls out.
3. In parallel, builds every sandbox image on a temporary instance with Packer
   (`infrastructure/packer/autojudge.pkr.hcl`) and creates the Autojudge AMI
   from the latest ECS-optimized Amazon Linux 2023 AMI. Sandboxes are tagged
   with the same version; a retried release reuses its AMI.
4. Applies the database and the migration task definition, runs Flyway as a
   one-off Fargate task in the private subnets, and fails the deployment if
   the migration fails. Then it applies the whole stack.
5. Builds the webapp with `VITE_API_URL` set to the Core CloudFront domain
   and `VITE_FARO_URL` set to the `telemetry_faro_url` output, uploads it to `<env>-forseti-webapp-bucket`, and invalidates the webapp
   distribution.

Before the first run, create for each environment (`infrastructure/README.md`
has step-by-step commands):

- A private, versioned S3 bucket for Terraform state (state contains the root
  password). Each environment stores `<env>/terraform.tfstate` with S3 locking.
- An IAM role trusted by GitHub OIDC for this repository and the matching
  GitHub environment, allowed to manage the stack's resources, push to ECR and
  build AMIs.
- `staging` and `production` GitHub environments with the variables
  `AWS_ROLE_ARN`, `TF_STATE_BUCKET`, `AUTOJUDGE_WORKERS`,
  `AUTOJUDGE_MIN_COUNT`, `AUTOJUDGE_MAX_COUNT` and
  `AUTOJUDGE_DESIRED_MESSAGES_BY_REPLICA`, and optionally `AWS_REGION`
  (default `us-east-1`), `CORE_DESIRED_COUNT` and `CORE_ALLOWED_ORIGINS` (a
  JSON list).

Each job in the reusable workflow uses the GitHub environment, so environment
protection rules apply to every job. To run Terraform locally, initialize the
backend with the same bucket:

```bash
cd infrastructure/staging
terraform init -backend-config="bucket=<state bucket>" -backend-config="region=us-east-1"
```

## AWS Core deployment

The staging and production Terraform stacks deploy Core on ECS Fargate behind
an ALB that is only reachable through a CloudFront distribution, which serves
the API over HTTPS without caching. A second CloudFront distribution serves the
webapp from its private S3 bucket. The stack requires `core_image` and
`core_migration_image`, which the deployment pipeline supplies. The webapp
CloudFront origin is always allowed by the API and the Core bucket's CORS; add
other origins with `core_allowed_origins`. The site is available at the
`webapp_cloudfront_domain_name` output.
Terraform generates the root password and
stores it in Secrets Manager; the secret ARN is available in the
`core_root_password_secret_arn` output. The password also appears in Terraform
state, so protect the state as a secret and do not commit it. Core uses the
RDS-managed database secret and an environment-specific EventBridge Scheduler
group. Core sends traces, metrics and logs to the environment's Alloy (see
[AWS telemetry stack](telemetry.md#aws-telemetry-stack)); its console logs also
go to the CloudWatch log group in the `core_log_group_name` output.

The pipeline applies Flyway migrations with the `<env>-forseti-core-migration-task`
task definition before rolling out Core; its logs are in the
`core_migration_log_group_name` output. Keep migrations compatible with the
running Core version, because they are applied before the new tasks start. RDS credentials are injected
when tasks start, so restart the ECS tasks after the database secret rotates.
Core issues secure `SameSite=None` cookies for its CloudFront domain. The
webapp and API use different `cloudfront.net` sites, so browsers that block
third-party cookies cannot keep a session until both are served from custom
domains under the same site.

## AWS Autojudge deployment

Both Terraform environments deploy Autojudge to a separate ECS cluster backed
by dedicated EC2 instances in private subnets. Fargate cannot mount the host
Docker socket. Tasks mount `/var/run/docker.sock` and `/tmp`, consume
`submission-queue`, publish to `submission-judged-queue`, and read/write
`attachments/*` in the Core bucket. There is no public listener. Tasks send
their telemetry to the environment's Alloy, and their console logs go to the
CloudWatch log group in the `autojudge_log_group_name` output.

The stack requires `autojudge_image`, `autojudge_ami_id`, and
`autojudge_sandbox_version`, which the deployment pipeline supplies. The AMI is
a custom x86_64 ECS-optimized AMI with Docker, the ECS agent, and these images:
`forseti-sb-cpp17`, `forseti-sb-java21`, `forseti-sb-node22`, and
`forseti-sb-python312`, all tagged with `autojudge_sandbox_version`.
`infrastructure/packer/autojudge.pkr.hcl` builds them from
`applications/autojudge/sandboxes/` and clears the ECS agent state. Retain the ECS-optimized boot ordering so that ECS starts
after cloud-init, do not preconfigure a cluster, and use `/dev/xvda` for the
root filesystem. Boot checks all four images before registering the host.

Autojudge autoscales on the size of `submission-queue`. Application Auto
Scaling tracks the visible plus in-flight messages divided by the running tasks
and keeps that ratio at `autojudge_desired_messages_by_replica`, between
`autojudge_min_count` (at least `1`, because target tracking cannot scale out
from zero) and `autojudge_max_count` tasks. An ECS capacity provider with
managed scaling adds and removes the EC2 hosts (one task per host) and protects
hosts with running tasks from scale-in. Container Insights is enabled on the
Autojudge cluster to provide the running task count. The hosts are `m6i.large` with a 50 GiB encrypted root disk; size the AMI
and submission memory limits accordingly, leaving room for the worker and OS.
Docker socket access grants host-level control, so never place other workloads
or secrets on these instances. Deployments may interrupt running submissions;
unfinished messages remain in SQS for retry. This configuration has not been
runtime-certified on your custom AMI.

## Check changes

From the repository root, install the dependencies needed for your changes.
For example:

```bash
(cd applications/autojudge && python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt)
(cd applications/webapp && npm ci)
(cd test/regression && npm ci && npx playwright install --with-deps)
python -m pip install mkdocs mkdocs-material
```

Activate the autojudge virtual environment before running its commands. The
core Gradle wrapper manages its own dependencies. Run each check below
separately from the repository root:

| Area | Commands |
| --- | --- |
| Core | `cd applications/core && ./gradlew ktlintCheck test koverVerify` |
| Autojudge | `cd applications/autojudge && make lint && make test` |
| Webapp | `cd applications/webapp && npm run lint && npm run i18n:lint && npm run test:coverage && npm run build` |
| Regression | `cd test/regression && npm run test` |
| Documentation | `cd documentation && mkdocs build` |

Install dependencies as needed using each area's existing manifest and
lockfile. Core and autojudge integration tests require Docker; the regression
suite requires the running full stack and sandbox images. The regression
workflow builds the base and Python images shown above. See the
[regression setup](https://github.com/leonfoliveira/forseti/blob/main/test/regression/AGENTS.md)
for browser installation and diagnostics.

Open `test/api/` in Bruno to explore API requests. Choose the development
environment, authenticate as needed, and check request side effects before
sending them.

## Contributing

Read [CONTRIBUTING.md](https://github.com/leonfoliveira/forseti/blob/main/CONTRIBUTING.md)
for issue and pull request requirements. It requires local regression tests
before a PR and a 90% coverage threshold. Add focused tests for behavior changes,
update documentation and dependent contracts, and report checks you could not
run.
