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

The staging and production Terraform stacks deploy Core on ECS Fargate behind
an ALB that is only reachable through a CloudFront distribution, which serves
the API over HTTPS without caching. A second CloudFront distribution serves the
webapp from its private S3 bucket. Before applying, supply `core_image` (built
from the current Core source). The image must be accessible to the ECS execution
role. The webapp CloudFront origin is always allowed by the API and the Core
bucket's CORS; add other origins with `core_allowed_origins`. Build the webapp with `VITE_API_URL` set to
`https://` plus the `core_cloudfront_domain_name` output and upload `dist/` to
the webapp bucket; the site is available at the `webapp_cloudfront_domain_name`
output.
Terraform generates the root password and
stores it in Secrets Manager; the secret ARN is available in the
`core_root_password_secret_arn` output. The password also appears in Terraform
state, so protect the state as a secret and do not commit it. Core uses the
RDS-managed database secret and an environment-specific EventBridge Scheduler
group. OpenTelemetry is disabled.

On the initial deployment, set `core_desired_count` to `0`, apply the stack,
and run the Flyway migrations from a machine that can reach the private RDS
instance. For example, from a checkout on that machine, set `FLYWAY_URL`,
`FLYWAY_USER`, and `FLYWAY_PASSWORD` securely using the RDS endpoint and
managed secret, then run:

```bash
docker run --rm \
  -e FLYWAY_URL -e FLYWAY_USER -e FLYWAY_PASSWORD \
  -v "$(pwd)/applications/core/src/main/resources/migration:/flyway/sql:ro" \
  flyway/flyway:11.9.2-alpine -connectRetries=60 migrate
```

Apply again with the desired task count after migration. Run migrations before
deploying future schema-dependent releases too. RDS credentials are injected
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
`attachments/*` in the Core bucket. There is no public listener, and telemetry
is disabled.

Supply `autojudge_image`, `autojudge_ami_id`, and
`autojudge_sandbox_version`. The image must be accessible to ECS. Prepare a
custom x86_64 ECS-optimized AMI with Docker, the ECS agent, and these images:
`forseti-sb-cpp17`, `forseti-sb-java21`, `forseti-sb-node22`, and
`forseti-sb-python312`, all tagged with `autojudge_sandbox_version`. Build them
from `applications/autojudge/sandboxes/` and test the sandbox runtime on the
AMI before deploying. Retain the ECS-optimized boot ordering so that ECS starts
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
