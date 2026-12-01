# Infrastructure agent guide

## Layout

- `development/docker-compose.yaml`: local Floci, Flyway migration, core, autojudge and webapp services; all services use Compose profiles.
- `development/volumes/floci/`: Floci CloudFormation and initialization assets.
- `production/` and `staging/`: independent AWS CloudFormation templates, deployment scripts, and non-secret settings in `environments/`. Modify and validate each environment intentionally; changes in one do not propagate to the other.
- `production/README.md`: stack dependencies, deployment procedures, mode changes, and known deployment limitations for both environments.
- `production/stacks/shared/` and `staging/stacks/shared/`: independent templates for account-wide ECR and certificate stacks. They deploy the same named AWS resources when targeting the same account; coordinate changes rather than deploying both copies blindly.

## Local development

From the repository root, select the Compose file and profiles before using Compose:

```bash
export COMPOSE_FILE=infrastructure/development/docker-compose.yaml
export COMPOSE_PROFILES=infra,core,autojudge,webapp
docker compose config --quiet
```

Services require Docker. The regression workflows also build the base and Python sandbox images; see `test/regression/AGENTS.md` and `.github/workflows/regression-test-branch.yaml`. Do not stop or delete shared containers or volumes without confirming ownership and impact.

## AWS deployment

- Scripts are `production/deploy.sh` and `staging/deploy.sh`. Each accepts its own environment or `shared`; existing stack names and exports must remain stable.
- Each script sources its own environment's settings, including for the `shared` target. Do not put secrets in these files.
- Templates use cross-stack CloudFormation exports. Check dependencies and deployment order before changing parameters, outputs, names, or resources.
- `Mode` controls idle/contest sizing; omitting it preserves the existing mode. Production prompts before switching to idle unless `--yes` is passed.
- `--dry-run` creates AWS change sets; it is not an offline check. Deployments can change billable resources or cause downtime. Never run AWS deployment commands without authorization and checking the target account, region, and impact.
- The first deployment requires special handling for database migrations and sandbox images; read `production/README.md` before deploying.
- CI deployment workflows are `.github/workflows/deploy-production.yaml` and `.github/workflows/deploy-staging.yaml`; maintain their environment-specific paths.

## Validation

From the repository root, run the checks used by `.github/workflows/check-template.yaml`:

```bash
cfn-lint infrastructure/{production,staging}/stacks/*.yaml infrastructure/{production,staging}/stacks/shared/*.yaml
shellcheck infrastructure/{production,staging}/deploy.sh infrastructure/test-deploy.sh
bash infrastructure/test-deploy.sh
```

The routing test uses a mock AWS CLI and does not deploy resources. Validate development Compose changes with `docker compose config --quiet` using the settings above. Do not edit generated artifacts, runtime data, or secrets.
