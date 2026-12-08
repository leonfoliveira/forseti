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

## AWS Core deployment

The production Terraform stacks deploy Core on ECS with the EC2
launch type: an Auto Scaling group of `t3.small` hosts (standard CPU credits,
one Core task each) in the public subnets, managed by an ECS capacity provider
that adds a host per task during rolling deployments. The hosts only accept
traffic from an ALB that is only reachable through a CloudFront distribution,
which serves the API over HTTPS without caching. The same ALB serves the
telemetry distribution. A second CloudFront distribution serves the
webapp from its private S3 bucket. The stack requires `core_image` and
`core_migration_image`, which the deployment pipeline supplies. The webapp
CloudFront origin is always allowed by the API and the Core bucket's CORS; add
other origins with `core_allowed_origins`. The site is available at the
`webapp_cloudfront_domain_name` output.
Terraform generates the root password and
stores it in the `<env>-forseti-core-root-password` SSM Parameter Store
SecureString (the `core_root_password_parameter_name` output), which Core reads
at sign-in. The password also appears in Terraform state, so protect the state
as a secret and do not commit it. Core uses the database password that
Terraform generates into the `<env>-forseti-core-db-password` parameter and an
environment-specific EventBridge Scheduler group. Core sends traces, metrics and logs to the environment's Alloy (see
[AWS telemetry stack](telemetry.md#aws-telemetry-stack)); its console logs also
go to the CloudWatch log group in the `core_log_group_name` output.

The pipeline applies Flyway migrations with the `forseti-production-core-migration-task`
task definition before rolling out Core. It runs as a one-off task on the Core
host, whose security group the database already allows, and its logs are in the
`core_migration_log_group_name` output. Keep migrations compatible with the
running Core version, because they are applied before the new tasks start. ECS
injects the database password when tasks start; it does not rotate.
The stack is served on the domain set by `TF_VAR_domain_name` in the workflows
(`forsetijudge.com`), whose Route 53 public hosted zone is created once outside
Terraform. A wildcard ACM certificate (`*.<domain>`, in `us-east-1`) covers every
subdomain, and each public endpoint has its own CloudFront distribution that
terminates HTTPS and forwards to the host over HTTP:

| Name | Serves |
| --- | --- |
| `*.<domain>` | The webapp, from S3. Any subdomain without its own record. |
| `api.<domain>` | Core (port 80 on the Core host). |
| `grafana.<domain>` | Grafana (port 3000 on the telemetry host). |
| `faro.<domain>` | The Faro receiver (port 12347 on the telemetry host). |
| `db.<domain>` | CNAME to the RDS endpoint, only reachable from the VPC. |
| `cache.<domain>` | CNAME to the ElastiCache node, only reachable from the VPC. |

The webapp is built with `VITE_API_URL=https://api.<domain>` and
`VITE_FARO_URL=https://faro.<domain>/collect`, so it calls Core and Faro
cross-origin. Core runs with `COOKIE_SECURE=true` and
`COOKIE_DOMAIN=<domain>`, which issues `Secure`, `SameSite=None` cookies shared by
every subdomain, and `ALLOWED_ORIGINS=https://*.<domain>`, which only lets HTTPS
pages under the domain make credentialed requests. Each entry of
`ALLOWED_ORIGINS` is an origin pattern, so a `*` subdomain wildcard is accepted.
The Faro receiver accepts the same origins (`FARO_ALLOWED_ORIGIN`). The Core and
telemetry hosts are still reachable directly by their public IPs over HTTP.

Loki, Mimir, and Tempo store their data in the environment's telemetry S3
bucket (`<env>-forseti-telemetry-bucket`) under the prefixes `loki/`, `blocks/`,
`ruler/`, `alertmanager/`, and `tempo/`. Their configs read `AWS_REGION` and
`TELEMETRY_BUCKET` from the task definition (`-config.expand-env=true`), and the
telemetry task role grants access to the bucket. Only the Tempo WAL and the
Loki/Mimir working directories stay on the host and are lost when the task is
replaced. Retention is not configured, so objects are kept until the bucket is
cleaned up.

The collector also sends a copy of every OTLP and Faro signal to AWS: traces to
X-Ray, logs to the `/otel/<app>-<env>-telemetry/logs` log group, and metrics in
Embedded Metric Format to the `/otel/<app>-<env>-telemetry/metrics` log group,
from which CloudWatch creates metrics in the `Forseti` namespace. Their only
dimensions are the data point attributes plus `service_name` and `environment`.
The collector's own metrics are not sent. The log groups keep data for 7 days
and are in the `otel_logs_log_group` and `otel_metrics_log_group` outputs of the
telemetry stack. The telemetry task role grants the writes.

## AWS Autojudge deployment

Both Terraform environments deploy Autojudge to a separate ECS cluster backed
by dedicated EC2 instances in the public subnets, whose public IP gives the
tasks access to AWS without a NAT gateway; their security group allows no
inbound traffic. ECS on EC2 lets the tasks mount the host Docker socket. Tasks mount `/var/run/docker.sock` and `/tmp`, consume
`submission-queue`, publish to `submission-judged-queue`, and read/write
`attachments/*` in the Core bucket. There is no public listener. Tasks send
their telemetry to the environment's Alloy, and their console logs go to the
CloudWatch log group in the `autojudge_log_group_name` output.

The stack requires `autojudge_ami_id`, which the production deployment
workflow (`.github/workflows/deploy-production.yaml`) supplies after building
the AMI with Packer. The workflow runs when a release is published (or manually, to
redeploy the latest release): it creates
the ECR repositories, pushes the Core, Autojudge, and telemetry images tagged
with the release tag (`app_version`), builds the AMI, and applies Terraform
(state in the `forseti-terraform-bucket` S3 bucket). The AMI is a custom x86_64 ECS-optimized AMI
(Amazon Linux 2023) with Docker, the ECS agent, and these images:
`forseti-sb-cpp17`, `forseti-sb-java21`, `forseti-sb-node22`, and
`forseti-sb-python312`, all tagged with the application version (`app_version`),
which is the tag Autojudge runs. `infrastructure/production/packer/autojudge.pkr.hcl`
builds them with `applications/autojudge/sandboxes/build.sh` and clears the ECS
agent state:

```bash
cd infrastructure/production/packer
packer init .
packer build -var app_name=forseti -var app_version=<version> .
```

Retain the ECS-optimized boot ordering so that ECS starts
after cloud-init, do not preconfigure a cluster, and use `/dev/xvda` for the
root filesystem. Boot checks all four images before registering the host.

Autojudge autoscales on the size of `submission-queue`. A CloudWatch alarm on
the visible plus in-flight messages triggers an Application Auto Scaling step
policy that runs one task per `autojudge_desired_messages_by_replica` messages,
between `autojudge_min_count` (at least `1`) and `autojudge_max_count` (at most
`20`, one policy step per task) tasks. A second alarm returns the service to
`autojudge_min_count` after five minutes without messages. An ECS capacity
provider with managed scaling adds and removes the EC2 hosts (one task per
host) and protects hosts with running tasks from scale-in. The hosts are
`m7i-flex.large` with a 30 GiB encrypted root disk; size the AMI and submission
memory limits accordingly, leaving room for the worker and OS. Flex instances
may run below full CPU performance for short periods, which can affect
time-limit measurements.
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
