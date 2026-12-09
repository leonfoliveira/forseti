# Developer and contributor guide

## Repository map

| Path | Purpose |
| --- | --- |
| `applications/core/` | Kotlin/Spring Boot API, domain logic, and workers. |
| `applications/autojudge/` | Python worker and Docker/Isolate sandboxes. |
| `applications/webapp/` | React/TypeScript frontend. |
| `applications/functions/` | Scheduled TypeScript AWS Lambda functions. |
| `infrastructure/` | Development Compose and AWS CloudFormation stacks. |
| `test/api/` | Bruno HTTP request collection. |
| `test/regression/` | Playwright end-to-end contest workflow. |
| `test/load/` | k6 load tests for the core API. |
| `documentation/` | This MkDocs site. |

Area-specific development notes are available in the
[repository](https://github.com/leonfoliveira/forseti). For system interactions,
see [Architecture](architecture.md) and [Database](database.md).

## Prerequisites

Use Java 21 for core, Python 3.12 for autojudge, Node.js 26 for webapp and
regression tests, Node.js 24 or later for functions, and Docker with Compose and Buildx for the development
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

The webapp is available at `http://localhost:5173`, and core at
`http://localhost:8080`. The development stack uses Floci to emulate AWS
services and runs the Flyway migration service. Other languages need their
corresponding sandbox images from `applications/autojudge/sandboxes/`.

The scheduled functions (`applications/functions/`) run in Floci's Lambda, from
the image that the `functions` service builds; they are not scheduled in
development. Invoke one with the AWS CLI, for example:

```bash
aws --endpoint-url http://localhost:4566 --region us-east-1 \
  lambda invoke --function-name dev-cleanup-uncommitted-attachments out.json
```

After changing a function, rebuild its image with
`docker compose up -d --build functions`.

To inspect a problem, use `docker compose logs <service>`. When finished, use
`docker compose down` from the same configured shell only if the stack is not
shared with others. This preserves volumes. Never remove volumes without
checking whether their data is needed.

## Design system

The webapp's colors, type, spacing, radius, shadow tokens and component
guidelines are published as the
[Forseti Design System](https://claude.ai/artifact/7PAUkisgfNxPsE8Uz8Ai8p).
Its token names match the CSS custom properties in
`applications/webapp/src/app/globals.css` (for example `--primary` and
`--muted-foreground`), so they map directly to Tailwind classes such as
`bg-primary`. When you change the theme variables or a shared component's look,
update the design system too.

## Production deployment

The AWS stacks, release workflow, and Autojudge AMI are described in
[Production deployment](deployment.md). Telemetry signals and how to inspect
them, in production and locally, are described in [Telemetry](telemetry.md).

## Check changes

From the repository root, install the dependencies needed for your changes.
For example:

```bash
(cd applications/autojudge && python3.12 -m venv .venv && .venv/bin/pip install -r requirements.txt)
(cd applications/webapp && npm ci)
(cd applications/functions && npm ci)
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
| Functions | `cd applications/functions && npm run lint && npm run test:coverage && npm run build` |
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

## Load tests

`test/load/` contains k6 load tests for the core API. Each run creates its own
contest, so use the regression or development environment, never production.
With the core running, run from `test/load/`:

```bash
./run.sh contest
PROFILE=load ./run.sh contest
PROFILE=spike ./run.sh sign-in
```

`run.sh` uses a local `k6` binary or the `grafana/k6` Docker image. Profiles
are `smoke` (default), `load`, `stress`, and `spike`; each scenario fails when
its error rate or latency thresholds are exceeded. See the
[load test guide](https://github.com/leonfoliveira/forseti/blob/main/test/load/AGENTS.md)
for scenarios and variables. In CI, collaborators run them on a pull
request by commenting `/load-test` (optionally followed by a profile, such as
`/load-test stress`), or on a branch through the manual load test workflow.

## Contributing

Read [CONTRIBUTING.md](https://github.com/leonfoliveira/forseti/blob/main/CONTRIBUTING.md)
for issue and pull request requirements. It requires local regression tests
before a PR and a 90% coverage threshold. Add focused tests for behavior changes,
update documentation and dependent contracts, and report checks you could not
run.
