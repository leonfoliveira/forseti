# Functions agent guide

This file applies to `applications/functions/` and all of its source and test files.

## Project overview

- AWS Lambda functions written in TypeScript for Node.js 24, scheduled or
  invoked by hand.
- Every function is bundled by esbuild into the same container image
  (`Dockerfile`, based on `public.ecr.aws/lambda/nodejs:24`). Each Lambda
  function picks its handler with its image command, `<name>/index.handler`.
- The functions run in the private subnets of the production VPC and reach the
  core PostgreSQL database and AWS APIs. Their roles, log groups, and schedules
  are in the `13-functions` infrastructure stack
  (`infrastructure/production/stacks/13-functions.yaml`); the functions themselves,
  a version per deployment, and their `live` alias are in the
  `deployment-03-functions` stack (`deployment/production/stacks/03-functions.yaml`).
  Scheduled functions are invoked asynchronously, through the `live` alias, by
  EventBridge Scheduler; manual functions have no schedule.
- Run commands from this directory:

  ```bash
  cd applications/functions
  npm ci
  ```

## Source layout

The package follows the hexagonal architecture used by core, the webapp and the autojudge. Every
interface lives in its own file, apart from its implementations:

- `src/domain/`: business constants (`params.ts`), with no dependencies.
- `src/port/input/usecase/`: use case interfaces with their command and result
  types (for example `CleanupUncommittedAttachmentsUseCase`).
- `src/port/output/`: interfaces the application needs from the outside world:
  `repository/AttachmentRepository`, `repository/ContestExportRepository`,
  `bucket/AttachmentBucket`, `bucket/ExportBucket`, `archive/Archive`,
  `logger/Logger`.
- `src/application/service/`: use case implementations. They depend only on
  `domain`, `port`, and `util`, never on AWS, pg, or Lambda types.
- `src/adapter/`: output port adapters and their technical helpers:
  `postgres/` (`PostgresAttachmentRepository`, `PostgresContestExportRepository`,
  `createPostgresPool`, `Queryable`, `ConnectionPool`, `PostgresConfig`), `s3/`
  (`S3AttachmentBucket`, `S3ExportBucket`, shared client, `isS3NotFound`),
  `zip/YazlArchive` (streamed zip),
  `secretsmanager/` (cached `getSecretString`), and `logger/JsonLogger` (one JSON
  object per line on stdout, with the context set by `setContext`).
- `src/config/`: `env.ts`, the `env` object whose getters read and validate the
  environment variables when accessed, and `composition.ts`, the composition root
  and the only module that instantiates adapters. Like the webapp's, it exports one
  `Composition` object typed with port interfaces (`logger` and the use cases).
  Every function bundle shares it, so its clients, repositories and services are
  created on first access (`util/LazyUtil.lazy`): a function only needs the
  environment variables and connections of what it uses. The Postgres pool
  connects on the first query and closes idle connections after 5 seconds.
- `src/function/<name>.ts`: the Lambda handler (driving adapter) of one function. It
  sets the function name and request ID as the context of `Composition.logger`
  (Lambda runs one invocation at a time per execution environment) and returns the
  result of its use case from `Composition`. It does not catch errors: Lambda logs
  an uncaught error and reports the invocation as failed, and its platform lines
  (`START`, `END`, `REPORT`) record the duration.
- `src/util/`: helpers with no dependency on the app wiring: `LazyUtil.lazy`,
  `ConcurrencyUtil.mapSettled`, and `DateTimeUtil.toUtcTimestamp`.
- `test/`: Jest tests (ts-jest) mirroring `src/`. `test/helpers.ts` has
  `memoryLogger()`, `stubEnv`/`restoreEnv`, and `silenceStdout()`.
- Import with the path aliases `@/` (`src/`) and `@/test/` (`test/`), configured in
  `tsconfig.json` (used by esbuild) and `jest.config.ts` (`moduleNameMapper`); do not
  use relative imports.
- `build.mjs`: bundles every `src/function/<name>.ts` to `dist/<name>/index.js`.

Dependencies point inwards: `function` → `config` → `adapter` →
`port`/`application` → `domain`. `application` and `port` never import from
`adapter`, `config`, or `function`, and `util` imports only ports.

## Functions

| Function | Schedule | What it does |
| --- | --- | --- |
| `exportContest` | Manual | Takes `{"contestId": "<uuid>"}` and streams a zip to `exports/<slug>-<yyyyMMddTHHmmssZ>.zip` in the core bucket (expired after 7 days by the bucket's lifecycle rule): `entities/<table>.json` with every row, as stored, of the contest's tables and their `_aud` tables (soft-deleted rows and password hashes included; only the contest's own members, so references to root are kept without its row) and the `revinfo` rows of the exported audit rows, all read in one repeatable read snapshot; `attachments/<id>` with the object of every committed, not deleted attachment; and `manifest.json`. Missing objects are logged and listed in the manifest. Any other failure aborts the upload, leaving no export, and fails the invocation. It returns the bucket, key and counts. Attachments are at most 10 MB and are read 16 ahead, so a contest of a few GB takes a few minutes, well within the 15-minute timeout. |
| `cleanupUncommittedAttachments` | Daily, 02:00 UTC | Deletes `attachments/<id>` from the core bucket for every attachment with `is_commited = false` and `updated_at` more than two hours ago (twice the upload URL expiration and core's commit window, so a commit in progress at the end of the window is never deleted; the schedule is 00:00 UTC plus that age). Missing objects are skipped. Then it soft deletes those attachments (`deleted_at` and `updated_at` set to the run time, `version` incremented) if they are still uncommitted, recording one Hibernate Envers revision per page in `revinfo` and `attachment_aud`. Attachments whose object could not be checked or deleted are logged, counted, and kept for the next run, without failing it. |

## Environment variables

Functions that use the database read `DB_HOST`, `DB_PORT` (default `5432`),
`DB_NAME`, `DB_USER`, `DB_PASSWORD_SECRET_ARN` (the plain-text password secret),
and `DB_SSL` (default `true`). The image sets `NODE_EXTRA_CA_CERTS` to the Amazon
RDS CA bundle, so TLS verifies the server certificate. Never put secret values in
environment variables: pass the secret ARN and read it with `getSecretString`
(`adapter/secretsmanager`).

`cleanupUncommittedAttachments` and `exportContest` also need
`ATTACHMENT_BUCKET_NAME` (exports are written to the same bucket). Set
`AWS_S3_FORCE_PATH_STYLE=true` (default `false`) when S3 is an emulator whose bucket
subdomains do not resolve, such as Floci in the development stack.

## Adding a function

1. Define the use case interface in `src/port/input/usecase/`, any new output port
   in `src/port/output/`, and implement the use case in `src/application/service/`.
   Implement new adapters in `src/adapter/`.
2. Add the environment variables to `env` in `src/config/env.ts`, wire the adapters
   and the service with `lazy` in `src/config/composition.ts`, and expose the use
   case through a getter of `Composition`. Then create `src/function/<name>.ts`, with
   `<name>` in camelCase (for example `cleanupUncommittedAttachments`),
   exporting `async function handler(event, context)`, which calls
   `Composition.logger.setContext({ function: "<name>", requestId: context.awsRequestId })`
   and returns `Composition.<useCase>.execute(...)`. Have the service log its start
   and result.
   The build picks up the file automatically. Add tests mirroring each file and keep
   coverage at 90% or more.
3. In `infrastructure/production/stacks/13-functions.yaml`, copy the section of an
   existing function (log group, role, schedule, and its outputs: function name, role
   ARN, log group name) and rename its resources; the schedule targets the
   `FunctionsAliasName` alias of the function and goes in `FunctionsScheduleGroup`. A
   manual function, like `exportContest`, has no schedule. In
   `deployment/production/stacks/03-functions.yaml`, copy the section of the same
   function (function, version, alias, and invoke config) and its parameters, and set
   `ImageConfig.Command` to `<name>/index.handler` (the camelCase file name). AWS resource names follow the infrastructure convention
   in kebab-case, for example `forseti-production-cleanup-uncommitted-attachments`.
   Give the role only what the function needs, on top of `FunctionsBasePolicy`. Keep
   names within 64 characters: `forseti-production-<kebab-name>-role`.
   Add the function to the development stack too: an `AWS::Lambda::Function` named
   `dev-<kebab-name>` in Floci's CloudFormation template, like
   `CleanupUncommittedAttachmentsFunction`.
4. If the function reaches a new resource over the network, open it in the
   functions security group (`05-security`). If its role needs an action that
   `permissions-boundary.json` does not allow, add it there and tell the user to
   update the policy in AWS by hand.
5. Update the table above, and note in the pull request that the
   [deployment](https://claude.ai/artifact/QeWMH1reeiSq1gV5RTRNkc) and [telemetry](https://claude.ai/artifact/DWDjTe1J5MXuqWoqNkZe89) documentation
   need updating when the function adds logs.

## Commands

```bash
npm run lint           # tsc --noEmit and ESLint
npm run test           # Jest
npm run test:coverage  # Jest with the 90% coverage thresholds
npm run build          # esbuild bundles in dist/
```

CI runs `lint`, `test:coverage`, and `build` (`.github/workflows/check-functions.yaml`).
The deploy workflow builds the image with `--platform linux/amd64 --provenance=false`,
because Lambda does not accept multi-platform image indexes or attestations.

The development stack (`infrastructure/development/`) runs the functions in Floci's
Lambda: the `functions` Compose service builds `forseti-functions:latest` and exits,
and Floci's CloudFormation template
(`infrastructure/development/volumes/floci/cloudformation/template.yaml`) defines one
`AWS::Lambda::Function` per function from that image, with its handler in
`ImageConfig.Command` and environment pointing at Floci (`AWS_ENDPOINT_URL`,
`AWS_S3_FORCE_PATH_STYLE=true`, `DB_SSL=false`, and the `dev-db-password` secret).
They are not scheduled there; invoke one with:

```bash
aws --endpoint-url http://localhost:4566 --region us-east-1 \
  lambda invoke --function-name dev-cleanup-uncommitted-attachments out.json
cat out.json
```

Pass the event of `exportContest` as raw JSON. In production, invoke
`forseti-production-export-contest` the same way (without `--endpoint-url`) and
raise the CLI read timeout, which defaults to 60 seconds, to the function's:

```bash
aws --endpoint-url http://localhost:4566 --region us-east-1 \
  lambda invoke --function-name dev-export-contest --cli-read-timeout 900 \
  --cli-binary-format raw-in-base64-out --payload '{"contestId": "<uuid>"}' out.json
aws --endpoint-url http://localhost:4566 --region us-east-1 \
  s3 cp "$(jq -r '"s3://\(.bucket)/\(.key)"' out.json)" .
```

After changing a function, rebuild the image with
`docker compose up -d --build functions`.

## Conventions

- Use `npm ci`, and change dependencies with `npm install`; do not hand-edit
  `package-lock.json`.
- Log through the `Logger` passed to the job, not `console`.
- Read the current time once in the handler and pass it to the service.
- Core stores timestamps as UTC in `timestamp` columns: write and compare them as
  UTC values without a zone (see `toUtcTimestamp`).
- Core soft deletes rows by setting `deleted_at` and filters on `deleted_at is null`.
  When a function updates a core row, also set `updated_at` and increment `version`
  (the JPA `@Version`), so a concurrent core update fails instead of overwriting it.
- Changes to audited core tables must write their Hibernate Envers revision like core
  would: in the same statement, insert a `revinfo` row (rev from
  `nextval('revinfo_seq')`, UTC timestamp; only if a row changed) and the `_aud` rows
  with the right `revtype` (0 add, 1 modify, 2 delete) and `_mod` flags. Follow the
  root member insert in core's `V3__create_member_table.sql` and
  `PostgresAttachmentRepository.softDeleteUncommitted`.
- Keep functions idempotent. Their invoke config does not retry, and the next
  scheduled run picks up what a failed run left.
- When a function depends on a core table or an S3 key layout, check the core
  entity, its migrations, and the adapter that owns the layout (for example
  `AttachmentS3Bucket.PREFIX`).
