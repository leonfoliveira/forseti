# Infrastructure agent guide

## Layout

- `development/docker-compose.yaml`: local Floci, Flyway migration, core, autojudge and webapp services; all services use Compose profiles.
- `development/volumes/floci/`: Floci CloudFormation and initialization assets.

## Local development

From the repository root, select the Compose file and profiles before using Compose:

```bash
export COMPOSE_FILE=infrastructure/development/docker-compose.yaml
export COMPOSE_PROFILES=infra,core,autojudge,webapp
docker compose config --quiet
```

Services require Docker. The regression workflows also build the base and Python sandbox images; see `test/regression/AGENTS.md` and `.github/workflows/regression-test-branch.yaml`. Do not stop or delete shared containers or volumes without confirming ownership and impact.
