# Production CDK agent guide

This file applies to `infrastructure/production/`, the AWS CDK (TypeScript) app of
the production environment. See [README.md](README.md) for the stacks, configuration,
images, and commands, and [../AGENTS.md](../AGENTS.md) for the infrastructure
conventions and how the workflows deploy it, which apply here too.

## Read the construct library docs before writing code

AWS CDK service documentation ships inside the aws-cdk-lib package. Before writing
constructs for a service, list the headings of its README with
`grep -n '^#' node_modules/aws-cdk-lib/<module>/README.md`, then read only the
sections for the constructs you use, for example with
`sed -n '<start>,<end>p' node_modules/aws-cdk-lib/<module>/README.md`. Do not read a
whole README into context or re-read a section you have already read. Not every
service has a README.

## Conventions

- Production is two stacks. Add resources to a component in `lib/components/`, or a
  new component extending `Component` in `forseti-production`, created in
  `lib/app.ts`; do not add stacks. Only what CloudFront reads from `us-east-1` belongs
  in `forseti-production-edge`.
- Name resources with `this.resourceName(component)` and tag them with
  `this.nameTag(construct, name)`. Name every role `forseti-production-*`;
  `ForsetiStack` applies the `forseti-permissions-boundary` to all of them.
- Put configuration in `lib/shared/config.ts` with a validated default. Create stack
  outputs with `this.output` and CloudFormation parameters with `this.parameter`, so
  their names do not depend on the construct path; keep parameters only for values
  changed outside a deploy (`CoreMinCount`, `AutojudgeMinCount`).
- Pass constructs between components through props. Do not use `Fn::ImportValue` or
  exports, and do not use `Fn::Split` on a value of the edge stack (CloudFormation does
  not resolve it over `Fn::GetStackOutput`).
- Security groups and their rules live in `Security`; other components import them
  immutable with `this.importSecurityGroup`.
- Build application images as Docker image assets (`lib/shared/images.ts`), for
  `linux/amd64`; exclude the files a developer machine has that the image does not
  copy, so they do not change its hash.
- Avoid constructs that add custom resources or Lambda functions (for example
  `restrictDefaultSecurityGroup`, `autoDeleteObjects`, `BucketDeployment`); the tests
  only allow the functions of `applications/functions/`.
- Keep the outputs read by the workflows and scripts (listed in `../AGENTS.md`) with the
  same names.

## Check your work

- `npm run lint`: tsc, ESLint (recommended and typescript-eslint rules, sorted imports,
  no unused imports), the Prettier check, and `lint:cfn` (`cdk synth` with placeholder
  context values, then cfn-lint, configured by `.cfnlintrc.yaml`; needs cfn-lint
  installed). `npm run format` fixes what ESLint and Prettier can.
- `npm test`: jest tests over the synthesized templates.
- `shellcheck -x ./scripts/*.sh` when changing the scripts.
- Do not run `cdk deploy`, `cdk destroy`, or `cdk bootstrap`. Run
  `./scripts/plan.sh` (`cdk diff`) only if the user provides credentials and
  asks for it. Report checks you could not run.
- Do not commit `cdk.out/`.
