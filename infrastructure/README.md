# Forseti infrastructure

CloudFormation templates of the AWS production infrastructure using a **Free Tier**
account, plus the Docker Compose stacks used for development and regression tests. The
infrastructure does not depend on a release: the templates, Packer template, and scripts
that deploy a release on it are in [deployment/](../deployment/AGENTS.md). See
[AGENTS.md](AGENTS.md) for conventions and the layout.

## Before the first production deploy

Production is deployed in two steps, by two workflows:

1. **Deploy Production Infrastructure** (`.github/workflows/deploy-production-infrastructure.yaml`,
   manual) deploys the infrastructure stacks from the selected branch: ECR repositories,
   network, database, cache, queues, clusters, load balancer, CloudFront, alarms. Run it
   before the first release, and again whenever the infrastructure changes.
2. **Deploy Production** (`.github/workflows/deploy-production.yaml`) runs when a GitHub
   release is published, or manually to redeploy the latest release. It builds the images
   and the Autojudge AMI of the release, deploys the deployment stacks (the Core and
   Autojudge services and hosts, and the Lambda functions), and uploads the webapp. It
   refuses to run until the infrastructure is deployed.

The workflows create almost everything, but they assume the items below already exist. Do them once,
in the AWS account and region (`us-east-2`) that will host production. The wildcard
certificate stack (`02-domain`) and the web ACL stack (`03-firewall`) are the only ones
deployed in `us-east-1`, because CloudFront only accepts certificates and web ACLs from
that region.

### 1. Check the AWS account

- Use a dedicated AWS account, or one with no existing `forseti-production-*` resources.
- The stack creates a VPC with two public and two private subnets, a NAT instance, an
  Application Load Balancer, two Auto Scaling groups of EC2 hosts (Core: 1 to
  `CoreMaxCount`; Autojudge: `AutojudgeMinCount` to `AutojudgeMaxCount`), a
  PostgreSQL instance, a Redis node, and CloudFront distributions, plus a CloudWatch RUM app monitor and a Cognito
  identity pool for the webapp's telemetry, and scheduled Lambda functions in the VPC
  (within the Lambda free tier at their daily rate). Make sure the account has quota for them
  (VPCs, Application Load Balancers, running On-Demand Standard vCPUs) and that its
  plan allows these instance types. They are not all free-tier eligible; the ALB and
  the NAT instance are billed while the stack exists.
- The stack also creates security services with a small monthly cost: an AWS WAF web
  ACL on `api.<domain>` (about $5 per web ACL, $1 per rule, four or five rules, and
  $0.60 per million requests), four Secrets Manager secrets ($0.40 each), a CloudTrail
  trail of management events (the first trail is free; its bucket keeps 90 days of logs),
  GuardDuty (a 30-day free trial, then a few dollars per month for an account this size),
  an IAM Access Analyzer for external access, and a monthly cost budget (both free).
  Check that the account's plan offers WAF, GuardDuty, and CloudTrail before the first
  deploy. A region allows only one GuardDuty detector and one account Access Analyzer:
  if the account already has them, set `CFN_GuardDutyEnabled=false` or
  `CFN_AccessAnalyzerEnabled=false` in the Deploy Production Infrastructure workflow `env`.
- Packer builds the AMI in the region's **default VPC** with a temporary `t3.small`.
  If the default VPC was deleted, recreate it
  (`aws ec2 create-default-vpc --region us-east-2`).

### 2. Create the hosted zone and delegate the domain

The stack serves the webapp on `*.<domain>`, and Core on `api.<domain>`, and adds `db.<domain>` and
`cache.<domain>` records. The domain is `CFN_DomainName` in the deploy and plan workflows
(`forsetijudge.com`). The workflows look up its Route 53 public hosted zone and pass its
ID to the stacks, which do not create it: destroying and recreating a zone would give it new name
servers and break the delegation at the registrar. Create it once:

```bash
aws route53 create-hosted-zone --name forsetijudge.com \
  --caller-reference "forseti-$(date +%s)" \
  --query DelegationSet.NameServers --output text
```

Then, at the registrar (GoDaddy: **My Products > the domain > DNS > Nameservers >
Change nameservers > I'll use my own nameservers**), replace the nameservers with the
four printed above. Check the delegation before deploying, because the deploy waits
for the ACM certificate to be validated through this zone:

```bash
dig +short NS forsetijudge.com
```

Delegation usually takes minutes but can take up to 48 hours. The hosted zone costs
about $0.50 per month and is kept by **Destroy Production**.

### 3. Give GitHub Actions AWS credentials

The workflows authenticate with the access keys of dedicated IAM users (GitHub OpenID
Connect federation is not available in the AWS free tier plan):

1. Create the permissions boundary of the stack roles: an IAM policy named exactly
   `forseti-permissions-boundary`, from
   [permissions-boundary.json](production/permissions-boundary.json). Every role the
   stacks create carries it, so a role can never do more than the boundary allows (no IAM
   changes, only the application services and the `forseti-production-*` buckets and
   roles). Create it by hand: the deploy user cannot create, change, or delete it. When
   the file changes, update the policy (a new default version) before the next deploy.
2. Create an IAM user for deployments, without console access.
3. Create a policy using [deploy-policy.json](production/deploy-policy.json) and attach
   it to the user.
4. Create an access key for the user (use case **Application running outside AWS**).
5. Create a GitHub environment named `production` (**Settings > Environments**), add the
   key as its environment secrets `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, and
   add maintainers as **Required reviewers**. Only the deploy and destroy jobs run in that
   environment, so no other workflow can read the keys, and each run waits for a
   reviewer's approval. Allow release tags (for example `v*`) and `main` in
   **Deployment branches and tags**.

The policy grants broad account-wide access to the infrastructure services, but it can
only create, change, and pass `forseti-production-*` roles that carry the permissions
boundary, and it cannot remove the boundary or change its policy, so the keys cannot be
used to create an administrator role. Still treat them as highly privileged: limit write
access to the repository to maintainers, protect tag creation so only they can publish a
release, and rotate the keys periodically and whenever they may have leaked. The
production workflows pin every action to a commit SHA; update the SHAs deliberately.

Set the repository or `production` environment variable `ALERT_EMAIL` (**Settings >
Secrets and variables > Actions > Variables**) to the address that receives the CloudWatch
alarms, the budget alerts, and the high-severity GuardDuty findings; after the first deploy, confirm the
subscription from the email AWS sends. Without it the alerts topic has no subscriber.

**Plan Production Infrastructure** creates a CloudFormation change set for every deployed
stack on every push to `main` (and manually), prints its changes, and deletes it; stacks
that do not exist yet are only reported. It plans the infrastructure stacks only, which
take no release parameter, so it shows what the next **Deploy Production
Infrastructure** run would apply. Change sets are never executed. It
needs a separate user, with read access plus permission to create and delete change
sets:

1. Create another IAM user, without console access.
2. Create a policy using [plan-policy.json](production/plan-policy.json) and attach it
   to the user. It grants read access to the stacks and their resources, change sets on
   the `forseti-production-*` stacks, and decryption of production parameters through
   SSM in `us-east-2`. Update the policy if the production region changes.
3. Create an access key for the user and add it as the repository secrets
   `AWS_PLAN_ACCESS_KEY_ID` and `AWS_PLAN_SECRET_ACCESS_KEY`.

The plan user can read production parameters; restrict access to its keys and to workflow logs accordingly. Some infrastructure read
permissions apply account-wide.

### 4. Validate the configuration

Run the same checks as CI from the repository root (no AWS credentials needed):

```bash
pip install cfn-lint
cfn-lint infrastructure/production/stacks/*.yaml deployment/production/stacks/*.yaml
shellcheck -x infrastructure/production/scripts/*.sh deployment/production/scripts/*.sh
```

Optionally, with credentials for the account, preview the changes to the deployed
stacks (the plan workflow does the same):

```bash
CFN_DomainName=forsetijudge.com CFN_HostedZoneId=<zone id> \
  infrastructure/production/scripts/plan-stack.sh 10-core
```

Do not deploy from a workstation; the workflows do it.

### 5. Deploy the infrastructure

Run **Deploy Production Infrastructure** from the Actions tab (**Run workflow**, on
`main`). The first run takes the longest, because it creates the RDS instance and the
ElastiCache node. Nothing runs the application yet: the clusters have no hosts until
the first release is deployed.

### 6. Prepare the release

- The release tag becomes `app_version` and the tag of every ECR image and sandbox
  image, so use a valid Docker tag such as `v1.0.0`.
- Make sure the `main` branch checks (`check-core`, `check-autojudge`, `check-webapp`,
  `check-infrastructure`, `check-deployment`) and the regression tests pass for the commit being released.
- Review Flyway migrations in `applications/core/src/main/resources/migration`. They run
  against the production database before the new Core version starts, so on the first
  deploy they create the whole schema.

### 7. Publish the release

Publishing the release starts **Deploy Production**. Its runs, and those of the other
production workflows, are serialized (`concurrency: deploy-production`), and a failed
run can be re-run from the Actions tab. To redeploy the latest release without publishing a new one, run
**Deploy Production** manually; it checks out and deploys the latest release's tag.
Watch the Packer step and the stack deployments in particular; the CloudFormation console
shows the events of a failed stack.

Later infrastructure changes are deployed with **Deploy Production Infrastructure**,
independently of releases. They must keep working with the deployed release (the
deployment stacks read their outputs on the next release), so deploy the infrastructure
first when a release needs it.

### If a deployment fails

When a run of either workflow fails or is cancelled, its last step (**Roll back deployed
stacks**) restores every stack the run had updated to its template and parameters from before the
run, in reverse order. CloudFormation already rolled back the stack that failed. The
rollback leaves some things as they are:

- Stacks created for the first time in the run stay in place. The next run updates them,
  or deletes and creates again a stack whose creation failed.
- Flyway schema changes are not undone, so the previous release must still work with the
  new schema.
- Images and the Autojudge AMI stay in ECR and EC2, and Core hosts already replaced by the
  instance refresh keep running.
- Webapp files already uploaded to S3 stay there.

If the rollback step fails, it lists the stacks it could not restore. Correct them from
the CloudFormation console before re-running or publishing another release. Re-running
a release is a retry, not a rollback to the previous version.

### Rolling back to the previous release

There is no rollback workflow. A manual run of **Deploy Production** deploys the latest
GitHub release, so to go back to the previous release:

1. Delete the latest release, keeping its tag (on the release page, or
   `gh release delete <tag> --repo leonfoliveira/forseti`, without `--cleanup-tag`).
   The previous release becomes the latest one.
2. Run **Deploy Production** from the Actions tab (**Run workflow**). It deploys the new
   latest release; its images are already in ECR, so they are not built again.

If the deploy fails, re-run only the failed job, or run **Deploy Production** again.

Flyway migrations are forward-only: the rollback does not revert schema changes made by
the deleted release, so the previous version must still work with the current schema.
Revert incompatible database changes manually before rolling back.

## After the first deploy

- Read the generated passwords from Secrets Manager. The root password signs in to the
  webapp as `root`:

  ```bash
  aws secretsmanager get-secret-value --region us-east-2 \
    --secret-id forseti-production-root-password --query SecretString --output text
  ```

- Updates in root passwords reflect immediately in the webapp.
- The site is served on any subdomain of the domain (for example
  `https://www.forsetijudge.com`), and Core on `https://api.forsetijudge.com`, both over HTTPS through CloudFront.
- Sign in as `root` and create the first contest and admin member. Root sessions
  expire after 15 minutes.
- Core runs in the private subnets and is only reachable through
  `https://api.<domain>`: the ALB accepts HTTP only from CloudFront (the
  `com.amazonaws.global.cloudfront.origin-facing` prefix list), and only forwards
  requests carrying the `X-Origin-Verify` header that the stack's own distribution adds
  (its value is the `forseti-production-core-origin-secret` secret). Other requests get
  403, and `/actuator` paths get 404, except `/actuator/health`, which the README
  status badge polls. The ALB health checks reach the hosts directly.
- The AWS WAF web ACL of `api.<domain>` (`03-firewall`) answers 429 to an IP address
  that sends more than `CoreSignInRateLimit` sign-in requests (`POST` to a path ending
  in `:sign-in`) or more than `CoreRateLimit` API requests in 5 minutes, and blocks
  requests matched by the AWS managed IP reputation and known bad inputs rule groups. A
  contest venue puts many contestants behind one public IP: before an on-site contest,
  add the venue's address to `CoreAllowedIpCidrs` (for example
  `CFN_CoreAllowedIpCidrs=203.0.113.10/32` in the Deploy Production Infrastructure workflow `env`) or raise the
  limits. Blocked requests appear in the web ACL's sampled requests and in the
  CloudWatch `AWS/WAFV2` metrics (in `us-east-1`).
- The NAT instance is a single host in one availability zone: if it stops, Core and
  Autojudge lose access to SQS, ECR, CloudWatch, and the other AWS APIs (S3 keeps
  working through the gateway endpoint). EC2 automatic recovery restarts it after a
  hardware failure.
- Capacity is set by stack parameters. Override them with `CFN_<name>` in the `env` of
  the workflow that deploys the stack (**Deploy Production** for the `deployment-*`
  stacks, **Deploy Production Infrastructure** for the others); see the [production deployment guide](https://claude.ai/artifact/QeWMH1reeiSq1gV5RTRNkc) for how each
  fleet scales:

  | Parameter | Stack | Default |
  | --- | --- | --- |
  | `NatInstanceType` | `04-network` | `t3.micro` |
  | `CoreDBInstanceClass` | `07-storage` | `db.t3.micro` |
  | `CoreCacheNodeType` | `07-storage` | `cache.t3.micro` |
  | `CoreInstanceType` | `10-core` | `t3.small` |
  | `AutojudgeInstanceType` | `deployment-02-autojudge` | `t3.small` |
  | `CoreTaskMemory` | `deployment-01-core` | `1792` (MiB) |
  | `AutojudgeTaskMemory` | `deployment-02-autojudge` | `384` (MiB) |
  | `CoreMinCount` | `deployment-01-core` | `1` |
  | `CoreMaxCount` | `10-core` (read by `deployment-01-core`) | `2` |
  | `AutojudgeMinCount`, `AutojudgeMaxCount` | `deployment-02-autojudge` | `1`, `2` |
  | `AutojudgeDesiredSubmissionsByInstance` | `deployment-02-autojudge` | `5` |
  | `CoreCloudFrontPriceClass` | `10-core` | `PriceClass_100` |
  | `WebappCloudFrontPriceClass` | `12-webapp` | `PriceClass_100` |
  | `CoreSignInRateLimit`, `CoreRateLimit` | `03-firewall` | `1000`, `5000` |
  | `CoreAllowedIpCidrs` | `03-firewall` | empty |
  | `CoreDBBackupRetentionDays` | `07-storage` | `7` |
  | `Core5xxThreshold` | `14-alarms` | `10` (in 5 minutes) |
  | `CoreLatencyThresholdSeconds` | `14-alarms` | `2` (p95) |
  | `SubmissionAgeThresholdSeconds` | `14-alarms` | `600` |
  | `CoreDBFreeStorageThresholdBytes` | `14-alarms` | `2147483648` (2 GiB) |
  | `MonthlyBudgetUsd` | `15-audit` | `100` |
  | `TrailRetentionDays` | `15-audit` | `90` |

  Core and Autojudge hosts must be x86_64 (the ECS-optimized and Packer AMIs). Change
  an instance type and its task memory together; the host memory comes from the
  instance type. Each Core task reserves 2048 CPU units and `CoreTaskMemory` MiB, shared
  by ADOT, the migration, and Core, whose JVM sizes its heap to 65% of it
  (`-XX:MaxRAM=<CoreTaskMemory>m -XX:MaxRAMPercentage=65`); it must fit the memory ECS
  registers on a host (a little less than the instance's, about 1.9 GiB on a
  `t3.small`), so a Core host needs at least 2 vCPUs. Autojudge runs one task per host,
  reserving `AutojudgeTaskMemory` MiB for ADOT and the worker, which judges one
  submission at a time; one sandbox of up to 1152 MiB (the 1024 MB problem memory limit
  plus 128 MB) runs beside it, outside the task reservation, so ECS does not account for
  it. An Autojudge host must fit about 200 MiB for the OS, Docker, and the ECS agent,
  the task, and the sandbox: 2 GiB with the defaults. The problem memory limit
  (`PROBLEM_MEMORY_LIMIT_MAX_MB` in Core and the webapp) is not a stack parameter: lower
  it before choosing an Autojudge host with less memory; burstable
  Autojudge types (`t2`, `t3`, `t3a`) run with unlimited CPU credits. Changing
  `CoreDBInstanceClass` or `CoreCacheNodeType` modifies the database or the cache in
  place, with a short interruption. The CloudFront price classes (`PriceClass_100`,
  `PriceClass_200`, or `PriceClass_All`) choose the edge locations of `api.<domain>` and
  `*.<domain>`: `PriceClass_100` only uses North America and Europe, so users elsewhere
  get higher latency.
- Container output (Core, the Flyway migration, Autojudge, and their ADOT collector
  sidecars) goes to CloudWatch Logs, in the log groups `/ecs/forseti-production-core`
  and `/ecs/forseti-production-autojudge`, kept for 7 days:

  ```bash
  aws logs tail /ecs/forseti-production-core --region us-east-2 --follow
  ```

- The database is encrypted at rest, has deletion protection, and keeps automated
  backups for `CoreDBBackupRetentionDays`; it is not Multi-AZ. The cache is encrypted at
  rest and in transit and requires the AUTH token in the
  `forseti-production-cache-auth-token` secret, which ECS injects into Core as
  `REDIS_PASSWORD`. Host volumes are encrypted, and the hosts only accept IMDSv2 with a
  hop limit of 1, so containers in bridge mode cannot read the instance role
  credentials. The ECR repositories have immutable tags and scan images on push; see
  the findings in the ECR console.
- The `14-alarms` stack owns the `forseti-production-alarms-topic` SNS topic, which
  emails `ALERT_EMAIL`, and CloudWatch alarms that notify it when they go into ALARM and
  back to OK:

  | Alarm (`forseti-production-...`) | Raised when |
  | --- | --- |
  | `core-unhealthy-alarm` | No healthy Core target behind the ALB for 3 minutes |
  | `core-5xx-alarm` | More than `Core5xxThreshold` 5XX responses (Core or ALB) in 5 minutes |
  | `core-latency-alarm` | p95 response time above `CoreLatencyThresholdSeconds` in 2 of 3 periods of 5 minutes |
  | `core-cpu-alarm`, `core-memory-alarm` | Core service CPU above 85% or memory above 90% for 15 minutes |
  | `autojudge-stalled-alarm` | The oldest `submission-queue` message is older than `SubmissionAgeThresholdSeconds` |
  | `autojudge-failed-submissions-alarm` | A submission failed to be judged 3 times and reached `submission-failed-queue` |
  | `submission-dlq-alarm`, `submission-judged-dlq-alarm`, `auto-freeze-dlq-alarm` | A dead-letter queue has messages |
  | `core-db-cpu-alarm`, `core-db-memory-alarm` | Database CPU above 80% or freeable memory under 100 MiB for 15 minutes |
  | `core-db-storage-alarm` | Database free storage under `CoreDBFreeStorageThresholdBytes` |
  | `core-cache-cpu-alarm`, `core-cache-memory-alarm` | Cache engine CPU above 80% or memory above 90% for 15 minutes |
  | `core-host-cpu-alarm`, `autojudge-host-cpu-alarm` | The average CPU of the group's hosts above 85% for 15 minutes |
  | `core-host-memory-alarm`, `autojudge-host-memory-alarm` | A host above 90% of its memory for 15 minutes (for Autojudge, the only metric that counts the sandboxes) |
  | `core-host-disk-alarm`, `autojudge-host-disk-alarm` | A host above 80% of its root volume |
  | `nat-status-check-alarm` | The NAT instance fails its status checks for 3 minutes |
  | `cleanup-uncommitted-attachments-errors-alarm` | A run of the function fails or times out |

  The host alarms read the `CWAgent` metrics of the CloudWatch agent that every Core
  and Autojudge host runs (CPU, memory, and root volume usage per Auto Scaling group);
  a host whose agent is not running sends no data and raises none. The CloudFront and
  WAF metrics are only in `us-east-1`, so they have no alarms.
  `pause.sh` disables the alarm actions and `resume.sh` enables them again.
- The `15-audit` stack records every management API call in the
  `forseti-production-audit-trail` CloudTrail trail (bucket
  `forseti-production-audit-trail-bucket`), runs GuardDuty and IAM Access Analyzer, and
  sends budget alerts (80% of actual or 100% of forecasted `MonthlyBudgetUsd`) and
  GuardDuty findings of severity 7 or more to the alerts topic of `14-alarms`.

## Moving an existing stack to the private subnets

The first deploy that moves the database and the cache to the private subnets replaces
them, because RDS and ElastiCache cannot change the subnet group of a running instance
inside the same VPC:

- The database is created again as `forseti-production-core-database`, **empty**.
  CloudFormation then deletes the old `forseti-production-core-db` with a final snapshot
  (`UpdateReplacePolicy: Snapshot`). To keep the data, restore that snapshot into the new
  instance (or `pg_dump` the old database before the release and `pg_restore` it after).
- The cache is created again as `forseti-production-core-cache-node`: sessions and
  cached leaderboards are lost, so every user signs in again.
- The Core and Autojudge ECS services are created again with capacity providers
  (`*-ecs-service`), and the Core Elastic IP is released.

Between the `07-storage` and the `10-core` deploys, the old Core task still
points at the deleted database, so plan the release outside a contest.

## Pausing production

To save costs while production is not used, run **Pause Production** from the Actions
tab and type `pause forseti-production` as confirmation. It runs
[pause.sh](production/scripts/pause.sh), which keeps every resource and its data and:

1. Disables the actions of the `14-alarms` alarms, which would report the stopped
   services.
2. Updates `deployment-01-core` and `deployment-02-autojudge` with their deployed templates and parameters,
   but `CoreMinCount` and `AutojudgeMinCount` set to `0`: every Core and Autojudge task
   stops and the capacity providers terminate the hosts.
3. Disables the schedules of the scheduled Lambda functions (`13-functions`), which need
   the database, and stops the database and then the NAT instance.

The API is offline while paused (the webapp still loads, but its requests fail). The
cache, the ALB, CloudFront, WAF, the S3 buckets, the database storage, and the audit
services cannot be stopped and keep being billed. RDS starts a stopped database again
after 7 days, so the workflow also runs daily and stops the database again when
production is paused (`CoreMinCount` is `0`); it does nothing otherwise.

Run **Resume Production** to start the NAT instance and the database, enable the
function schedules, and set
`CoreMinCount` and `AutojudgeMinCount` back (inputs, default `1`); it waits until the
services are stable and enables the alarm actions again. **Deploy Production** and
**Deploy Production Infrastructure** refuse to run while production is paused.

## Destroying production

Run **Destroy Production** from the Actions tab (**Run workflow**) and type
`destroy forseti-production` as confirmation. It runs
[destroy-all.sh](production/scripts/destroy-all.sh), which:

1. Deletes the deployment stacks (`deployment-03-functions` to `deployment-01-core`),
   then the infrastructure stacks in reverse order (`15-audit` to `01-params`), skipping
   stacks that do not exist, so a failed run can simply be re-run. Before deleting
   `deployment-02-autojudge` and `10-core`, it removes the scale-in protection that ECS sets on the Auto
   Scaling group hosts.
2. Deletes the ECR images and empties the application buckets (submissions,
   attachments and the webapp) before deleting them. It stops the CloudTrail trail and
   empties its bucket, and turns off the database deletion protection.
3. Deregisters the autojudge AMIs built by Packer and deletes their snapshots.

The hosted zone and the GitHub releases are kept, so running **Deploy Production
Infrastructure** and then **Deploy Production** recreates production, with new generated
passwords and an empty database.

RDS takes a final snapshot before the database is deleted (`DeletionPolicy: Snapshot`;
CloudFormation names it after the stack). Restore it manually if the data is needed.
Snapshots are billed for
storage, so delete the final snapshot once it is no longer needed.
