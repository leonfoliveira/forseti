# Load tests agent guide

This file applies to `test/load/` and all of its k6 scenarios and helpers.

## Purpose

- k6 load tests for the core HTTP API.
- Each run creates its own contest through the API, so runs are isolated from
  each other and from regression data.
- Run against the regression or development Docker Compose environment, or a
  dedicated environment. Never run against production: the scenarios create
  contests, members, attachments, submissions, and clarifications.

## Running

k6 is not required locally: `run.sh` uses a local `k6` binary when available
and falls back to the `grafana/k6` Docker image with host networking.

Start the core (the webapp and autojudge are optional) from the repository root:

```bash
export COMPOSE_FILE=infrastructure/regression/docker-compose.yaml
docker compose up -d --build --wait --wait-timeout 300 core
```

Then, from this directory:

```bash
./run.sh contest
PROFILE=load ./run.sh contest
PROFILE=spike ./run.sh sign-in
```

Extra arguments are passed to `k6 run`, for example `./run.sh contest --summary-mode full`.
Each run writes its end-of-test summary to `results/<scenario>-<profile>-<timestamp>.json`.
Do not commit `results/`.

## Scenarios

- `scenarios/contest.js`: a running contest. Setup creates and force-starts a
  contest with problems, contestants, and judges, then signs every member in.
  Three k6 scenarios run in parallel:
  - `contestants`: ramping VUs that read the contestant dashboard and, with
    configurable probabilities, upload code and create a submission or a
    clarification, followed by a think time.
  - `spectators`: a constant arrival rate of anonymous spectator dashboard reads.
  - `judges`: constant VUs that read the judge dashboard.
  Teardown force-ends the contest; started contests cannot be deleted.
- `scenarios/sign-in.js`: a constant arrival rate of contestant sign-ins
  (bcrypt verification and session creation). Teardown deletes the contest.

## Profiles and variables

| Variable | Default | Description |
| --- | --- | --- |
| `PROFILE` | `smoke` | `smoke`, `load`, `stress`, or `spike` (see `lib/profiles.js`). |
| `API_URL` | `http://localhost:8080` | Core API origin. |
| `ROOT_PASSWORD` | `forsetijudge` | Root password of the target environment. |
| `CONTESTANTS` | per profile | Contestants created in the contest (and peak VUs for `contest`). |
| `JUDGES` | `2` | Judges created and judge VUs in `contest`. |
| `SUBMISSION_PROBABILITY` | `0.1` | Chance of a submission per contestant iteration. |
| `CLARIFICATION_PROBABILITY` | `0.02` | Chance of a clarification per contestant iteration. |
| `AUTO_JUDGE` | `false` | Enables auto judging, which sends submissions to the autojudge queue. |
| `K6_IMAGE` | `grafana/k6:2.4.0` | Docker image used when `k6` is not installed. |

A contest supports at most 500 members, so `CONTESTANTS + JUDGES` must not exceed 500.

## CI

Load tests have their own workflows, independent of the regression suite:

- `/load-test` comment on a PR from a repository collaborator:
  `.github/workflows/load-test-pr.yaml`. An optional profile can follow the
  command, for example `/load-test stress`; the default is `smoke`. The result
  is reported back as a PR comment.
- Manual branch run: `.github/workflows/load-test-branch.yaml`, with the profile
  as a `workflow_dispatch` input.

Both workflows build and start only the core service (with Floci and the
migration) from the regression Compose file, run `./run.sh contest` and then
`./run.sh sign-in` (which still runs if the contest scenario fails), and upload
`test/load/results/` with Compose diagnostics.

## Conventions

- Contest slugs and member logins include a per-run ID so concurrent or
  repeated runs against the same environment never collide.
- Signing in deletes the member's other sessions. Sessions are created in
  `setup()` and shared through its data; do not sign the same member in from
  several VUs during a scenario.
- Tag every request with a stable `name` so thresholds and summaries group
  requests by endpoint rather than by URL with IDs.
- Keep thresholds in the scenario `options`, per endpoint `name`, and keep
  `http_req_failed` and `checks` thresholds.
- Keep API calls in `lib/client.js` and contest setup in `lib/fixtures.js`.
  Update them when core endpoints, payloads, or validation rules change.
- Upload fixtures come from `test/files/`; k6 `open()` paths are relative to
  the file that calls it.
- With `AUTO_JUDGE=true`, the autojudge and sandbox images must be running, and
  its throughput, not the core, usually limits submission processing.

## Before completing a change

- Validate scripts with `docker run --rm -v "$PWD/..:/test" -e PROFILE=smoke grafana/k6:2.4.0 inspect /test/load/scenarios/<scenario>.js`.
- Run the smoke profile of every changed scenario against a healthy core.
