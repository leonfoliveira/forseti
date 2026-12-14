# Forseti production (CDK)

The AWS production environment as an AWS CDK app in TypeScript, deployed as two
CloudFormation stacks by `cdk deploy --all`:

| Stack                     | Region      | Contents                                                               |
| ------------------------- | ----------- | ---------------------------------------------------------------------- |
| `forseti-production-edge` | `us-east-1` | `Domain` (wildcard certificate) and `Firewall` (Core web ACL), which CloudFront only accepts from that region |
| `forseti-production`      | `us-east-2` | every other component                                                  |

The deploy, plan, pause, resume, and destroy workflows run the scripts in
[`./scripts/`](./scripts/); see
[`../AGENTS.md`](../AGENTS.md) for how production is deployed.

## Layout

- `bin/production.ts`: the app entry point.
- `lib/app.ts`: `defineProduction(app)` creates the two stacks and their components,
  and passes constructs between them.
- `lib/components/`: one construct per component: `Params`, `Domain`, `Firewall`,
  `Network`, `Security`, `Storage`, `Messaging`, `Telemetry`, `Core`, `Autojudge`,
  `Webapp`, `Functions`, `Alarms`, and `Audit`.
- `lib/shared/config.ts`: reads and validates the configuration from the CDK context.
- `lib/shared/base.ts`: `ForsetiStack` (stack name, region, tags, permissions boundary)
  and `Component` (naming helpers, outputs, and parameters of the stack).
- `lib/shared/ecs.ts`: the ECS cluster, Auto Scaling group and capacity provider of
  Core and Autojudge, the container log group, and the ADOT collector sidecar.
- `lib/shared/images.ts`: the Docker image assets of the applications.
- `test/production.test.ts`: jest tests over the synthesized templates.

## Configuration

Settings come from the CDK context: `cdk.json`, or `-c <key>=<value>` on the command
line, which wins. These have no default and must be passed on each synth or deploy
(`./scripts/deploy.sh` and `plan.sh` look them up):

| Key                      | Value                                                                    |
| ------------------------ | ------------------------------------------------------------------------ |
| `hostedZoneId`           | Route 53 hosted zone of `domainName`                                     |
| `cloudFrontPrefixListId` | `com.amazonaws.global.cloudfront.origin-facing` managed prefix list ID   |
| `appVersion`             | release tag                                                              |
| `autojudgeAmiId`         | Autojudge AMI built by Packer                                            |

`cdk.json` sets `domainName`, the CDK bootstrap qualifier (`forseti`), and the toolkit
stack name (`forseti-cdk-toolkit`). Every other key has a default (see `defaults` in
`lib/shared/config.ts`), for example `alertEmail`, `coreAllowedIpCidrs`
(comma-separated), `coreMaxCount`, `autojudgeInstanceType`, or `guardDutyEnabled`; set
it in the `context` of `cdk.json` to change it in production. `account` is optional and
defaults to the account of the CLI credentials. Invalid or missing values fail the
synth with one error that lists them all.

`CoreMinCount` and `AutojudgeMinCount` are CloudFormation parameters of
`forseti-production`, with the `coreMinCount` and `autojudgeMinCount` settings as
defaults, so `pause.sh` and `resume.sh` can change them with
`update-stack --use-previous-template`. `cdk deploy` keeps their deployed values.

## Images

`Core`, `Autojudge`, and `Functions` build their images from `applications/` as Docker
image assets (`linux/amd64`); the Flyway migration image is built from
`./images/core_migration.Dockerfile`, with the migrations folder as the
named build context `migration`. `cdk deploy` pushes them to the bootstrap repository,
`cdk-forseti-container-assets-<account>-<region>`, tagged with the hash of their
sources, and skips the images whose tag already exists. Synthesizing only hashes the
sources; it does not need Docker.

## Commands

Run from this folder after `npm ci`, with [cfn-lint](https://github.com/aws-cloudformation/cfn-lint)
installed (`pip install cfn-lint`):

```bash
npm run lint    # tsc, ESLint, Prettier, then lint:cfn
npm run format  # fixes what ESLint and Prettier can
npm test        # jest tests over the synthesized templates
```

`npm run lint:cfn` synthesizes both stacks with placeholder context values (no AWS
credentials needed) and runs cfn-lint on the templates in `cdk.out/`, configured by
[.cfnlintrc.yaml](.cfnlintrc.yaml). It ignores W3005 because `lambda.Function` makes
each function depend on its role, which the role reference already implies.

`cdk diff` and `cdk deploy` need AWS credentials and the real context values; use
`./scripts/plan.sh`, which only reads. `cdk deploy` changes production:
only the deploy workflow runs it.
