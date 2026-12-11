---
name: dev-run
description: Build the local development environment (Docker Compose with Floci) and run it, or rebuild a service after a change.
---

# Dev Run Skill

Build and run the telemetry-free development stack from `infrastructure/development/docker-compose.yaml`. Run every
command from the repository root. Floci emulates AWS (S3, SQS, PostgreSQL, Redis, Lambda), a Flyway service applies the
migrations, and Core, Autojudge and the webapp run from images built from `applications/`.

1. Check that Docker with Compose and Buildx is available (`docker compose version`, `docker buildx version`). If not,
   tell the user and stop.
2. Check for conflicts. The stack uses host ports 5173, 8080, 8081, 4566, 6379-6399 and 7001-7099, the same as the
   regression stack. Run `docker ps --format '{{.Names}}\t{{.Ports}}'`. If `regression-forseti-*` or other containers hold those
   ports, ask the user before stopping them; never stop containers you did not start without asking.
3. Select the Compose file and validate it. `COMPOSE_FILE` must be set again in every new shell before any
   `docker compose` command:

   ```bash
   export COMPOSE_FILE=infrastructure/development/docker-compose.yaml
   docker compose config --quiet
   ```

4. Find what needs building. [changed.sh](changed.sh) prints each target whose image is missing or whose inputs
   changed since it was last built (tracked and untracked files, minus git-ignored ones and tests), one per line, from
   `sandboxes`, `functions`, `core`, `autojudge` and `webapp`:

   ```bash
   .agents/skills/dev-run/changed.sh
   ```

   Hashes are kept in `.git/dev-run/`, shared by every worktree like the images are. When the user asks for a full
   rebuild, run `.agents/skills/dev-run/changed.sh --reset` first.

5. Build only the listed targets, then mark each one right after its build succeeds, so a failed build is retried next
   time. Builds take minutes the first time; use a long timeout or run them in the background.
   - `sandboxes`: all language images (base, c17, cpp17, java21, kotlin2, node22, python312):

     ```bash
     (cd applications/autojudge/sandboxes && docker buildx bake --load -f docker-bake.hcl)
     .agents/skills/dev-run/changed.sh --mark sandboxes
     ```

   - Application targets, in one call:

     ```bash
     docker compose build <targets>
     .agents/skills/dev-run/changed.sh --mark <targets>
     ```

   If nothing is listed, build nothing. Then start the stack; Compose recreates only the containers whose image or
   configuration changed:

   ```bash
   docker compose up -d --wait --wait-timeout 180
   docker compose ps -a
   ```

   `functions` and `migration` exit with code 0 once done; every other service must be `healthy`. The migration service
   reads the SQL files from a mount, so it needs no build; it runs pending migrations on every `up`.

6. If `up` fails or a service is unhealthy, read its logs (`docker compose logs --tail 200 <service>`), starting with
   `floci`, then `migration`, `core`, `autojudge` and `webapp`. Report the error to the user instead of retrying blindly.
7. Tell the user the stack is up:
   - Webapp: http://localhost:5173
   - Core API: http://localhost:8080 (health: http://localhost:8080/actuator/health)
   - Autojudge health: http://localhost:8081/health
   - Floci (AWS endpoint): http://localhost:4566, region `us-east-1`, credentials `forsetijudge`/`forsetijudge`
   - Root password: `forsetijudge` (development only)

## Rebuilding after a change

Repeat steps 3 to 5: only the changed images are rebuilt and only their containers restarted. Notes:

- The webapp bakes `API_URL` and `WEBAPP_URL` in at build time, and `changed.sh` does not watch the Compose file: after
  changing a service's build args in it, rebuild that target by hand and mark it.
- Do not edit an applied migration on a stack with data without asking; it fails Flyway validation.
- Lambda functions are not scheduled in development; invoke one with
  `aws --endpoint-url http://localhost:4566 --region us-east-1 lambda invoke --function-name <name> out.json`.

## Stopping

Only when the user asks, and only if nobody else uses the stack:

```bash
docker compose down
```

This keeps the `dev-floci_data` volume (database, buckets, queues). Never pass `-v` or remove volumes unless the user
explicitly asks and confirms the data is not needed.
