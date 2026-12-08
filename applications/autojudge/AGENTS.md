# Autojudge application agent guide

This file applies to `applications/autojudge/` and all of its source and test files.

## Project overview

- Python 3.12.11 application that consumes submission jobs from AWS SQS.
- Flask provides the health-check API; Gunicorn starts the API and the judge worker threads.
- AWS S3 stores submission code and test-case attachments; AWS SQS transports submission jobs and judged results.
- Docker plus Isolate run submitted code in isolated language-specific containers.
- Pydantic models validate environment and submission data.
- OpenTelemetry provides traces, metrics, and logs.
- Run commands from this directory:

  ```bash
  cd applications/autojudge
  ```

## Source layout

- `autojudge/api.py`: Flask application and `/health` endpoint.
- `autojudge/worker.py`: SQS polling, trace-context extraction, message handling, and deletion.
- `autojudge/task_protection.py`: ECS task scale-in protection while submissions are judged.
- `autojudge/judge.py`: S3 downloads, test-case parsing, sandbox execution, result evaluation, detail storage, and judged-result publishing.
- `autojudge/schema/`: Pydantic message schemas.
- `autojudge/config/`: environment, AWS, and Docker configuration.
- `autojudge/sandbox/`: Docker/Isolate execution, language commands, and run metadata/result models.
- `autojudge/util/`: small shared parsing helpers.
- `autojudge/observability/`: metrics and OpenTelemetry setup.
- `gunicorn.conf.py`: Gunicorn lifecycle hooks that run one `Worker` in each post-fork process/thread.
- `sandboxes/`: Dockerfiles and build script for C++17, Java 21, Python 3.12, and Node 22.
- `test/unit/`: mocked, fast unit tests.
- `test/integration/`: Docker, Floci/AWS, and sandbox integration tests.

The package is also used as an importable namespace; preserve imports under `autojudge.*` unless the file is intentionally using its current configuration conventions.

## Setup and dependencies

Use Python 3.12.11. The authoritative runtime and test dependencies are `requirements.txt`; `pyproject.toml` configures pytest, coverage, Black, and isort.

```bash
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

CI uses Python 3.12 and installs `requirements.txt`, so keep it and `uv.lock` aligned when dependencies change. Do not edit `htmlcov/` or other generated coverage output as source.

## Common commands

```bash
# Install dependencies
make install

# Run the health/API entrypoint through Gunicorn
make run

# Run all tests and coverage
make test
# Equivalent:
python3 -m pytest

# Run only unit tests
python3 -m pytest test/unit

# Run integration tests
python3 -m pytest test/integration

# Run one test module
python3 -m pytest test/unit/test_judge.py

# Run a single test
python3 -m pytest test/unit/test_judge.py::test_evaluate

# Check lint/format without modifying files
make lint

# Format and then run flake8
make format
```

CI builds the sandbox images with `sandboxes/docker-bake.hcl` (cached through GitHub Actions), then runs `make lint` and `make test` with `REQUIRE_SANDBOX_IMAGES=1` (see `.github/workflows/check-autojudge.yaml`). Docker is required for sandbox and integration tests.

## Sandbox images

Build the language sandbox images from `sandboxes/`:

```bash
cd sandboxes
./build.sh
```

`docker-bake.hcl` builds the same images with BuildKit for CI (`docker buildx bake --load`); production and the AMI use `build.sh`.

The script builds and tags the following images with `$VERSION` (default `latest`; Autojudge runs `<image>:<VERSION>`, and the AMI build in `infrastructure/production/packer/` sets it to the app version):

- `forseti-sb-base`
- `forseti-sb-cpp17`
- `forseti-sb-java21`
- `forseti-sb-node22`
- `forseti-sb-python312`

Keep `LANGUAGE_CONFIGS` in `autojudge/sandbox/language_config.py` synchronized with the sandbox Dockerfiles and integration fixtures. Sandbox containers must remain networkless, non-privilege-enhancing, resource-limited, and process-limited.

Isolate runs in control group mode (`--cg`): `DockerSandboxContainer.start()` delegates the container's cgroup v2 hierarchy to Isolate, memory limits use `--cg-mem`, and memory limit exceeded comes from `cg-oom-killed`. Do not switch back to `--mem`, which limits address space and prevents the Java and Node runtimes from starting at 256 MB.

Do not weaken Docker sandbox isolation casually. Changes to `DockerSandboxContainer` must preserve container cleanup and result-status mapping for:

- accepted output
- wrong answer
- compilation error
- runtime error
- time limit exceeded
- memory limit exceeded

## Configuration

- Environment loading is implemented with Pydantic Settings in `autojudge/config/env.py`.
- Required AWS/test settings are established by `test/conftest.py` before application imports.
- AWS clients are module-level boto3 clients in `autojudge/config/aws_config.py`.
- `gunicorn.conf.py` reads `env.port`, `env.workers`, and `env.debug`.
- Secret and AWS settings must come from environment variables or a local `.env`; never hardcode real credentials.
- Preserve the existing camelCase submission message keys (`submissionId`, `codeId`, `testCasesId`, and similar) at the SQS/HTTP boundary.
- The health endpoint checks both S3 and the submission SQS queue. Health failures should return HTTP 503.

## Judge and worker conventions

- SQS polling should receive, process, and delete messages without deleting failed jobs.
- Receive one message at a time and judge it inside `task_protection.protect()`
  (`autojudge/task_protection.py`), which turns on ECS task scale-in protection through
  `ECS_AGENT_URI` while any worker of the task is judging, so scale-in and deployments
  never stop a task mid-submission. Without `ECS_AGENT_URI` (local, regression) it does
  nothing, and agent failures are only logged.
- `gunicorn.conf.py` stops the worker on shutdown and waits up to `graceful_timeout`
  for the current submission; keep it below the ECS `StopTimeout` of the container.
- `Worker._handle_body()` must validate messages through `SubmissionSchema` before judging.
- Trace context extraction and propagation must remain intact across SQS receive/process/send paths.
- `Judge.judge()` downloads code and test cases from `attachments/<id>` in S3.
- Test cases are CSV rows containing input and expected output.
- Judge only approved test cases until the first failure; preserve this short-circuit behavior.
- Store run details in S3 as CSV attachments and publish the resulting `detailsId`.
- Judged messages must retain the existing answer, test-count, resource-max, and details fields.
- Catch and report judge failures in metrics/logs; do not let a worker crash from a malformed or failed submission.

## Testing

The pytest configuration:

- discovers tests under `test/`
- adds the application directory to `pythonpath`
- requires 90% coverage for `autojudge`, measuring branches too
- generates terminal and `htmlcov/` reports
- defines the `integration` marker

Mutation testing: `[tool.mutmut]` in `pyproject.toml` mutates `judge.py`, `parse_util.py` and
`submission_schema.py` against the unit tests. mutmut is not in `requirements.txt`; install it
(`pip install mutmut==3.10.0`) and run `mutmut run`, then `mutmut results` / `mutmut show <name>`.
Its working copy `mutants/` is ignored. It runs weekly in `.github/workflows/mutation-test.yaml` and
fails below a 70% score; most survivors are log, span and metric names. Tests must not depend on
their location in the tree (they also run from `mutants/`).

Unit test conventions:

- Mock AWS, Docker, Flask, and SQS dependencies with `unittest.mock.patch` or pytest fixtures.
- Put unit tests in mirrored areas under `test/unit/`.
- Use `SubmissionSchema` for realistic submission payloads.
- Patch `s3_client`, `sqs_client`, or `DockerSandboxContainer` at the module that imports them.
- Test success, malformed/failed processing, message deletion, and status mapping branches.

Integration test conventions:

- `test/integration/conftest.py` starts Floci for S3/SQS and dynamically patches application AWS clients.
- Docker-backed tests skip when their required sandbox image is absent, unless
  `REQUIRE_SANDBOX_IMAGES` is set, as in CI, which makes them fail instead.
  Check sandbox images through `ensure_sandbox_image` in `test/integration/conftest.py`.
- The judged queue is shared by the tests; read results with `receive_judged`,
  which matches the message by `submissionId`.
- Build sandbox images before running sandbox or language-result integration tests.
- Integration fixtures use fixed test bucket/queue names and should avoid assumptions about local AWS emulators.
- Keep integration fixtures isolated; use generated IDs for submissions, code attachments, test cases, and messages.

## Formatting and linting

- Black line length is 88.
- isort uses the Black profile.
- flake8 checks `autojudge/` through `make lint`.
- Run `make format` after broad Python changes, then inspect the diff; it runs isort and Black but also flake8.
- Preserve existing imports and formatting patterns. Avoid introducing new framework-specific abstractions for small changes.

## Before completing a change

- Run focused tests first, then `make test`.
- Run `make lint`.
- If changing sandbox behavior, build or identify the required image and run the matching integration test.
- If changing AWS or SQS contracts, update the JSON Schemas in `contracts/sqs/` and
  `test/unit/test_contracts.py`, then verify unit mocks and Floci integration expectations.
- Keep coverage at or above 90%.
- Check Docker cleanup and exception paths after judge or sandbox changes.
