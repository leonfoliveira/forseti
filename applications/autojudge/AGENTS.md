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

The package follows the hexagonal architecture used by core, the webapp and the
functions. Every interface lives in its own file, apart from its implementations:

- `autojudge/domain/`: dataclasses and enums with no dependencies (`Submission`,
  `Language`, `Answer`, `TestCase`, `RunResult`/`RunStatus`, `JudgeResult`/`TestCaseOutput`)
  and the judging rule `judging.evaluate`.
- `autojudge/port/input/usecase/`: use case interfaces (`JudgeSubmissionUseCase`,
  `CheckHealthUseCase`).
- `autojudge/port/output/`: interfaces the application needs from the outside world:
  `bucket/AttachmentBucket`, `queue/SubmissionJudgedQueueProducer`,
  `sandbox/Sandbox` and `sandbox/SandboxFactory`, `protection/TaskProtection`, and
  `health/HealthIndicator`. They are `abc.ABC` classes.
- `autojudge/application/service/`: use case implementations (`JudgeSubmissionService`:
  downloads, sandbox execution, evaluation, detail storage and publishing;
  `CheckHealthService`). `application/helper/test_case_zip.py` reads the test cases zip and
  writes the run output zip; `application/helper/version_sort.py` orders test cases like `ls -v`.
- `autojudge/adapter/`: output port adapters and their technical helpers:
  `aws/` (boto3 client factories), `s3/` (`S3AttachmentBucket`, `S3BucketHealthIndicator`),
  `sqs/` (`SQSSubmissionJudgedQueueProducer`, `SQSQueueHealthIndicator`, `sqs_trace_context`),
  `docker/` (`DockerSandbox`, `DockerSandboxFactory`, `LANGUAGE_CONFIGS`, `IsolateMeta`), and
  `ecs/` (`ECSTaskProtection`).
- `autojudge/worker/`: the SQS consumer (driving adapter) `SubmissionWorker`, which polls,
  extracts the trace context, validates the body through `SubmissionMessage` (the camelCase
  message DTO), runs the use case and deletes the message.
- `autojudge/api/http/health_controller.py`: Flask application (driving adapter) and the
  `/health` endpoint.
- `autojudge/config/`: `env.py` (Pydantic Settings), `telemetry.py` (OpenTelemetry SDK setup),
  and `composition.py`, the composition root and the only module that instantiates
  adapters. Its `composition` object creates clients, adapters and services on first access
  (`functools.cached_property`), typed with port interfaces.
- `autojudge/util/`: helpers with no dependency on the app wiring: `metrics.py` (OpenTelemetry
  instruments), `id_generator.py` (UUIDv7), and `parse_util.py`.
- `gunicorn.conf.py`: Gunicorn lifecycle hooks that run one `SubmissionWorker` in each post-fork process/thread.
- `sandboxes/`: Dockerfiles and build script for C 17, C++17, Java 21, Kotlin 2, Python 3.12, and Node 22.
- `test/unit/`: mocked, fast unit tests, mirroring `autojudge/`; `test/unit/builders.py` builds
  domain objects.
- `test/integration/`: Docker, Floci/AWS, and sandbox integration tests.

Dependencies point inwards: `api`/`worker` → `config` → `adapter` →
`port`/`application` → `domain`. `domain`, `port`, `application` and `util` never import
from `adapter`, `config`, `worker` or `api`, nor AWS, Docker, Flask or Pydantic.
Keep imports absolute under `autojudge.*`; packages are namespace packages (no
`__init__.py`).

## Setup and dependencies

Use [uv](https://docs.astral.sh/uv/). `pyproject.toml` is the single source of the dependencies: runtime
dependencies in `[project] dependencies`, development and test tools in the `dev` dependency group. `uv.lock` pins
them, and CI, the Docker image (`--no-dev`) and local development all install from it. It also configures pytest,
coverage, Black, isort, and Pyright.

```bash
# Creates .venv with the Python version in .python-version (3.12.11) and installs the locked dependencies
make install

# Add or upgrade a dependency; both update uv.lock, which is committed
uv add <package>==<version>
uv add --dev <package>==<version>
uv lock --upgrade-package <package>
```

Never edit `uv.lock` by hand. CI runs `uv sync --locked`, which fails when `uv.lock` does not match `pyproject.toml`.
Do not edit `htmlcov/` or other generated coverage output as source.

## Common commands

Every `make` target runs through `uv run`, in the project environment.

```bash
# Install dependencies
make install

# Run the health/API entrypoint through Gunicorn
make run

# Run all tests and coverage
make test
# Equivalent:
uv run python -m pytest

# Run only unit tests
uv run python -m pytest test/unit

# Run integration tests
uv run python -m pytest test/integration

# Run one test module
uv run python -m pytest test/unit/application/service/test_judge_submission_service.py

# Run a single test
uv run python -m pytest test/unit/domain/test_judging.py::test_evaluate

# Check lint/format without modifying files
make lint

# Format and then run flake8 and Pyright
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
- `forseti-sb-c17`
- `forseti-sb-cpp17`
- `forseti-sb-java21`
- `forseti-sb-kotlin2` (`kotlinc` is pinned, with its SHA-256, in `kotlin2.Dockerfile`)
- `forseti-sb-node22`
- `forseti-sb-python312`

Keep `LANGUAGE_CONFIGS` in `autojudge/adapter/docker/language_config.py` and the `Language` enum synchronized with the sandbox Dockerfiles and integration fixtures. Sandbox containers must remain networkless, non-privilege-enhancing, resource-limited, and process-limited.

Isolate runs in control group mode (`--cg`): `DockerSandbox.start()` delegates the container's cgroup v2 hierarchy to Isolate, memory limits use `--cg-mem`, and memory limit exceeded comes from `cg-oom-killed`. Do not switch back to `--mem`, which limits address space and prevents the Java and Node runtimes from starting at 256 MB.

Compilers run in the container outside Isolate, under `timeout --signal=KILL` with a wall time of
`DockerSandbox.COMPILE_TIME_LIMIT_S`. `DockerSandbox.compile()` raises `CompilationError`
(`port/output/sandbox/compilation_error.py`) only when the compiler ran and failed or was killed; the service
turns only that into `COMPILATION_ERROR`, and any other error propagates so the submission is retried.

Do not weaken Docker sandbox isolation casually. Changes to `DockerSandbox` must preserve container cleanup and result-status mapping for:

- accepted output
- wrong answer
- compilation error
- runtime error
- time limit exceeded
- memory limit exceeded

## Configuration

- Environment loading is implemented with Pydantic Settings in `autojudge/config/env.py`.
- Required AWS/test settings are established by `test/conftest.py` before application imports.
- boto3 and Docker clients are created by `autojudge/config/composition.py` through the
  factories in `autojudge/adapter/aws/` and `autojudge/adapter/docker/`, after the
  fork, so each worker process has its own. Never instantiate adapters elsewhere.
- `gunicorn.conf.py` reads `env.port`, `env.workers`, and `env.debug`.
- Secret and AWS settings must come from environment variables or a local `.env`; never hardcode real credentials.
- Preserve the existing camelCase submission message keys (`submissionId`, `codeId`, `testCasesId`, and similar) at the SQS/HTTP boundary.
- The health endpoint checks both S3 and the submission SQS queue. Health failures should return HTTP 503.

## Judge and worker conventions

- SQS polling should receive, process, and delete messages without deleting failed jobs.
- Receive one message at a time and judge it inside `TaskProtection.protect()`
  (`autojudge/adapter/ecs/ecs_task_protection.py`), which turns on ECS task scale-in
  protection through `ECS_AGENT_URI` while any worker of the task is judging, so scale-in and
  deployments never stop a task mid-submission. Its in-progress count is shared memory, so
  `gunicorn.conf.py` creates it in the master, before forking. Without `ECS_AGENT_URI`
  (local, regression) it does nothing, and agent failures are only logged.
- `gunicorn.conf.py` stops the worker on shutdown and waits up to `graceful_timeout`
  for the current submission; keep it below the ECS `StopTimeout` of the container.
- While a message is being judged, `SubmissionWorker` extends its SQS visibility timeout from a background
  thread (`visibility_extension_interval_s`, every 60 s by default, to 300 s), so a long judging is never delivered
  to another worker. A failed extension is only logged; the judging goes on.
- Echo the message's `judgingId` in the judged message: core uses it to skip results of an earlier judging
  attempt.
- `SubmissionWorker._handle_body()` must validate messages through `SubmissionMessage` before judging;
  an invalid message (for example an unknown language) is not deleted, so it reaches the dead-letter queue.
- Trace context extraction and propagation must remain intact across SQS receive/process/send paths.
- `JudgeSubmissionService.execute()` downloads code and test cases through `AttachmentBucket`
  (`attachments/<id>` in S3) and passes the code to the sandbox as bytes.
- Test cases are a zip of `<name>.in` / `<name>.ans` pairs at its root, run in the order of
  `ls -v` / `sort -V` on their names (GNU coreutils 9.x `filevercmp`, ported in `version_sort.py`).
- Judge only approved test cases until the first failure; preserve this short-circuit behavior.
- Store the run output in S3 as a zip attachment (`<name>.in/.ans/.out/.err` per run plus
  `summary.csv`) and publish the resulting `outputId`.
- Judged messages must retain the existing answer, test-count, resource-max, and output fields.
- Catch and report judge failures in metrics/logs; do not let a worker crash from a malformed or failed submission.

## Testing

The pytest configuration:

- discovers tests under `test/`
- adds the application directory to `pythonpath`
- requires 90% coverage for `autojudge`, measuring branches too
- generates terminal and `htmlcov/` reports
- defines the `integration` marker

Unit test conventions:

- Test services with `MagicMock(spec=<Port>)` collaborators passed to their constructors, and
  adapters with mocked clients; patch modules only for metrics and ID generation.
- Put unit tests in mirrored areas under `test/unit/` (each folder has an `__init__.py`).
- Use `test/unit/builders.py` for domain objects and `SubmissionMessage` for realistic payloads.
- Test success, malformed/failed processing, message deletion, and status mapping branches.

Integration test conventions:

- `test/integration/conftest.py` starts Floci for S3/SQS; its `composition` fixture is a fresh
  `Composition` whose AWS clients point to Floci.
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
- Pyright type-checks `autojudge/` and `test/` (standard mode, settings in `[tool.pyright]`)
  through `make lint` and `make format`, so CI fails on type errors. It uses the project environment
  through `uv run`. Narrow optional values instead of silencing errors;
  keep `cast`/`# type: ignore` for untyped third-party APIs, with a comment.
- Run `make format` after broad Python changes, then inspect the diff; it runs isort and Black but also flake8 and Pyright.
- Preserve existing imports and formatting patterns. Avoid introducing new framework-specific abstractions for small changes.

## Before completing a change

- Run focused tests first, then `make test`.
- Run `make lint`.
- If changing sandbox behavior, build or identify the required image and run the matching integration test.
- If changing AWS or SQS contracts, update the JSON Schemas in `contracts/sqs/` and
  `test/unit/test_contracts.py`, then verify unit mocks and Floci integration expectations.
- Keep coverage at or above 90%.
- Check Docker cleanup and exception paths after judge or sandbox changes.
