# Regression tests agent guide

This file applies to `test/regression/` and all of its Playwright specifications, actors, entities, fixtures, and utilities.

## Purpose

- End-to-end regression suite for the Forseti contest workflow.
- Runs against the dedicated telemetry-free Docker Compose regression environment (`infrastructure/regression/`), not just a unit or mocked application.
- The default scenario creates a contest, adds role members, starts the contest, creates submissions and print requests, judges submissions, answers clarifications, and ends/freeze states.
- Node.js 26 and Playwright Chromium are used in CI.

## Local setup

Run commands from this directory:

```bash
cd test/regression
npm ci
npx playwright install --with-deps
```

The suite expects the application composition to be running before Playwright starts. It uses the same host ports as the development stack (5173, 8080, 4566), so stop the development stack first.
From the repository root, configure Compose as the regression workflows do:

```bash
export COMPOSE_FILE=infrastructure/regression/docker-compose.yaml

docker compose config --quiet
docker compose build --progress=plain --pull
```

From the repository root, build the base and Python 3.12 sandbox images before
running submission scenarios:

```bash
(
  cd applications/autojudge/sandboxes
  docker buildx build --load -t forseti-sb-base:latest -f base.Dockerfile .
  docker buildx build --load -t forseti-sb-python312:latest -f python312.Dockerfile .
)
```

Start the composition from the repository root:

```bash
docker compose up -d --wait --wait-timeout 180
docker compose ps -a
```

In the same shell, stop the environment when finished, provided it is not in
use by others. This preserves volumes; CI removes them in its isolated runner.

```bash
docker compose down
```

If using a new shell, set `COMPOSE_FILE` again before
running Compose commands. Run the test commands below from `test/regression/`.

## Running tests

```bash
# Run all Playwright tests
npm run test

# Open Playwright UI mode
npm run test:ui

# Run with Playwright debugging
npm run test:debug

# Open the HTML report
npm run test:report
```

The package scripts use `playwright test`; pass a spec or grep with npm arguments when needed:

```bash
npx playwright test test/default.spec.ts
npx playwright test -g "Default contest behaviour"
npx playwright test test/default.spec.ts --project=chromium
npx playwright test --headed
```

For a different webapp origin:

```bash
BASE_URL=http://localhost:5173 npm run test
```

For a different core API origin:

```bash
API_URL=http://localhost:8080 ROOT_PASSWORD=forsetijudge npm run test
```

Do not commit credentials or real secrets. The regression suite uses development-only defaults.

## Playwright configuration

`playwright.config.ts` defines:

- test directory: `test/`
- Chromium desktop project only
- fully parallel test scheduling
- one worker
- 300-second test timeout
- 15-second assertions timeout
- 5-second action timeout
- 15-second navigation timeout
- no slow motion, unless `SLOW_MO` (milliseconds) is set to watch a local run
- HTML reporting
- video kept only for failed tests
- first-retry tracing
- CI-only retries, `failOnFlakyTests` (a test that passes only on retry fails
  the run), and forbidden `test.only` usage

The default web base URL is `http://localhost:5173`. The default API base URL is `http://localhost:8080`.

## Source layout

- `test/default.spec.ts`: the primary full-contest scenario, one `test.step`
  per stage so reports show which stage failed.
- `test/access.spec.ts`: independent role-access scenarios (dashboard tabs per
  role and the settings page by URL), set up through `ApiAdapter`.
- `test/actor/`: page actors and role-specific page interactions.
- `test/entity/`: typed contest, member, problem, submission, leaderboard, announcement, clarification, and print-request data.
- `test/util/ApiAdapter.ts`: root sign-in and API setup, including
  `createStartedContest` for scenarios whose setup is not under test.
- `test/util/DateUtil.ts`: date formatting helpers.
- `test/util/FileUtil.ts`: fixture file loading helpers.
- `test/files/`: uploaded PDFs, zipped test cases (`.in`/`.ans` pairs), member fixtures, and submission source programs.
- `test/config.ts`: API URL and development root password configuration.
- `playwright.config.ts`: Playwright environment and runner settings.

## Page actor pattern

Use the existing actor pattern for UI scenarios:

- `Actor` handles shared authentication, navigation, header/theme, toast, and dialog behavior.
- `ActorOn*Page` classes extend `Actor` and encapsulate interactions for one page.
- Specs instantiate actors for root, admin, judge, staff, contestant, and other roles.
- Page classes should interact through `data-testid` locators and visible labels; avoid CSS/XPath selectors unless no stable UI contract exists.
- Actor methods should describe user intent, such as `createSubmission`, `forceStart`, or `publishClarification`.
- Navigation methods should return the appropriate `ActorOn*Page` instance.
- Keep API setup limited to operations that are not themselves the behavior under test. UI behavior should be exercised through the webapp.

## Entities and fixtures

- Prefer typed objects from `test/entity/` instead of anonymous nested payloads.
- Create unique contest slugs for isolated scenarios, for example with `Math.random()` or generated IDs.
- Update the shared mutable `contest.status` as workflow steps change it.
- Store submission, problem, member, announcement, clarification, and print-request fixtures alongside scenario setup.
- Add input fixtures under `test/files/` and use `FileUtil` to upload them.
- API payload enum values must match core API names; `ApiAdapter` translates display enum values to API keys.

## Regression workflow conventions

The suite is triggered in two ways:

- `/regression` comment on a PR from a repository collaborator: `.github/workflows/regression-test-pr.yaml`
- manual or scheduled branch run: `.github/workflows/regression-test-branch.yaml`

Both workflows:

1. Validate Docker Compose.
2. Build the full application composition.
3. Build base and Python sandbox images.
4. Start the Compose services (Floci, migration, core, autojudge, webapp).
5. Install Node dependencies and Chromium.
6. Run `npm run typecheck` and `npm run test`.
7. Preserve Compose diagnostics and Playwright reports/videos.
8. Tear down the Compose environment and volumes.

Load tests run in separate workflows; see the [load test guide](../load/AGENTS.md).

CI sets `CI=true`, so Playwright forbids `test.only`, enables one retry, and uses a single worker.

## TypeScript conventions

- Strict TypeScript is enabled in `tsconfig.json`.
- Use the `@/test/*` path alias for suite imports.
- Keep classes and entity types explicit.
- Use Playwright `expect`, `Page`, and locator APIs rather than raw DOM selectors.
- Account for role and authentication state when reusing a `Page` between actors.
- Do not use fixed sleeps (`waitForTimeout`). `Actor.waitForDashboard()` waits
  until the dashboard's live updates are connected (the hidden
  `listener-status` marker with `data-status="CONNECTED"`) or the wait page is
  shown; sign-in and tab navigation already call it.
- Await every locator assertion, and assert counts with
  `await expect(locator).toHaveCount(n)`, which retries, never with
  `expect(await locator.count())`, which reads once and races SSE updates.
- Wait for the UI condition that ends an interaction (for example a menu that
  closes after an async action) before starting the next one.
- Increase only the existing timeout configuration or Playwright locator assertion timeouts when justified.

## Adding or changing a scenario

1. Reuse existing entities and actor methods before creating new abstractions.
2. Add role/page behavior to `test/actor/` instead of embedding long locator chains in `default.spec.ts`.
3. Add typed entities under `test/entity/`.
4. Add file fixtures under `test/files/` only when a real upload/download path is needed.
5. Update API setup in `ApiAdapter` when core contracts or root authentication change.
6. Update page actors when `data-testid`, route, or role behavior changes.
7. Keep the scenario independent by generating a unique contest slug and avoiding shared fixture assumptions.
8. Run the focused spec locally against the full Compose environment, then run the complete suite.

## Artifacts and diagnostics

- Playwright output goes to `test-results/`.
- HTML reports go to `playwright-report/`.
- Videos and traces are captured according to `playwright.config.ts`.
- The CI workflows upload reports, videos, traces, Compose logs, container status, and Docker diagnostics.
- Do not edit or commit `test-results/`, `playwright-report/`, or generated videos as source.

## Before completing a change

- Validate TypeScript with `npm run typecheck` (CI runs it before the suite).
- Run the focused regression spec against a healthy Docker Compose environment.
- Run `npm run test` for complete regression behavior when infrastructure permits.
- Review `test-results/` and `playwright-report/` for failures or generated evidence.
- Inspect Docker Compose logs if UI, API, SSE, or autojudge behavior fails.
