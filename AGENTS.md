# Forseti agent guide

Forseti is a monorepo for a competitive programming contest platform.

## Find the right guide

- [Core API](applications/core/AGENTS.md): Kotlin/Spring Boot application.
- [Autojudge](applications/autojudge/AGENTS.md): Python submission judge and sandbox.
- [Webapp](applications/webapp/AGENTS.md): React/TypeScript frontend.
- [Infrastructure](infrastructure/AGENTS.md): local development and AWS environments.
- [Bruno API collection](test/api/AGENTS.md): core HTTP requests.
- [Regression tests](test/regression/AGENTS.md): Playwright end-to-end tests.
- [Documentation](documentation/AGENTS.md): MkDocs site and editing guidance.

`.github/workflows/` contains CI and deployment workflows.

## Working across the repository

- Keep changes focused on the affected application or infrastructure. Follow the
  more specific guide for every area changed.
- When changing API, queue, attachment, or other cross-service contracts, check
  the producer and consumers and update related tests and documentation.
- When changing telemetry (OpenTelemetry/Faro configuration, metrics, or the
  local Grafana stack), update `documentation/docs/telemetry.md`.
- Run focused checks for the affected areas first. See
  [CONTRIBUTING.md](CONTRIBUTING.md) for coverage, regression testing, and pull
  request requirements; report checks that could not be run.
- Do not commit credentials, secrets, generated reports, or build outputs.
