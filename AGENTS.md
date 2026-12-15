# Forseti agent guide

Forseti is a monorepo for a competitive programming contest platform.

## Find the right guide

- [Core API](applications/core/AGENTS.md): Kotlin/Spring Boot application.
- [Autojudge](applications/autojudge/AGENTS.md): Python submission judge and sandbox.
- [Webapp](applications/webapp/AGENTS.md): React/TypeScript frontend.
- [Functions](applications/functions/AGENTS.md): scheduled TypeScript AWS Lambda functions.
- [Infrastructure](infrastructure/AGENTS.md): CloudFormation of the production infrastructure
  (independent of releases), the stack tooling, and the Compose stacks.
- [Deployment](deployment/AGENTS.md): what deploys a release on the production
  infrastructure (deployment stacks, Packer AMI, image builds).
- [Bruno API collection](test/api/AGENTS.md): core HTTP requests.
- [Regression tests](test/regression/AGENTS.md): Playwright end-to-end tests.

`.github/workflows/` contains CI and deployment workflows.

The user, developer, deployment, database and telemetry documentation is published as
Claude artifacts linked from the [README](README.md#documentation), not kept in the
repository. When a change makes one of them outdated, say which one in the pull request.

[BUSINESS_RULES.md](BUSINESS_RULES.md) lists the contest, judging, freeze and leaderboard rules and the code that owns
each one; keep it in sync when changing those rules.

## Working across the repository

- Keep changes focused on the affected application or infrastructure. Follow the
  more specific guide for every area changed.
- When changing API, queue, attachment, or other cross-service contracts, check
  the producer and consumers and update related tests and documentation.
- SQS messages between core and autojudge are specified as JSON Schemas in
  `contracts/sqs/`, which both applications test against; change the schema
  first (see `contracts/sqs/README.md`).
- The HTTP API and SSE events between core and webapp are specified as JSON
  Schemas in `contracts/api/`, which both applications test against; change
  the schema first (see `contracts/api/README.md`).
- When changing telemetry (OpenTelemetry/ADOT/CloudWatch RUM configuration,
  or metrics), note in the pull request that the [telemetry documentation](https://claude.ai/artifact/DWDjTe1J5MXuqWoqNkZe89)
  needs updating.
- Run focused checks for the affected areas first. See
  [CONTRIBUTING.md](CONTRIBUTING.md) for coverage, regression testing, and pull
  request requirements; report checks that could not be run.
- Do not commit credentials, secrets, generated reports, or build outputs.

## Working with atifacts and github

- Always use English language for commit messages, pull requests, and documentation.
