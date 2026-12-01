# Infrastructure agent guide

## Layout

- `development/docker-compose.yaml`: local Floci, Flyway migration, core, autojudge and webapp services; Compose starts all of them together.
- `development/volumes/{alloy,grafana,loki,mimir,tempo}/`: configuration for the telemetry services; see `documentation/docs/telemetry.md`.
- `development/volumes/grafana/dashboards/`: provisioned Grafana dashboard JSON; the provider is `provisioning/dashboards/dashboards.yaml`.
- `development/volumes/floci/`: Floci CloudFormation and initialization assets.

## Local development

From the repository root, select the Compose file before using Compose:

```bash
export COMPOSE_FILE=infrastructure/development/docker-compose.yaml
docker compose config --quiet
```

Services require Docker. The regression workflows also build the base and Python sandbox images; see `test/regression/AGENTS.md` and `.github/workflows/regression-test-branch.yaml`. Do not stop or delete shared containers or volumes without confirming ownership and impact.
