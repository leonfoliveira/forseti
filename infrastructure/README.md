# Forseti infrastructure

CloudFormation templates of the AWS production infrastructure, sized for contests of up
to 500 members (see [Sizing and cost](#sizing-and-cost)), plus the Docker Compose stacks used for development and regression tests. The
infrastructure does not depend on a release: the templates, Packer template, and scripts
that deploy a release on it are in [deployment/](../deployment/AGENTS.md). See
[AGENTS.md](AGENTS.md) for conventions and the layout.

## Workflows

Production is operated by four manual workflows (Actions tab, **Run workflow**), which
run one at a time (`concurrency: deploy-production`) in the `production` environment:

| Workflow | What it does |
| --- | --- |
| **Deploy Production** (`deploy-production.yaml`) | Deploys the infrastructure stacks from the branch it runs on, then a release (input `release`, empty for the latest): its images, its Autojudge AMI, the deployment stacks, and the webapp. It creates production from nothing, restoring the data a teardown kept, or updates a running one. |
| **Scale Up Production** (`scale-up-production.yaml`) | Sets the contest capacity (inputs, with the defaults of [Sizing and cost](#sizing-and-cost)). |
| **Scale Down Production** (`scale-down-production.yaml`) | Sets the idle capacity, the capacity of a fresh deploy. |
| **Destroy Production** (`destroy-production.yaml`) | Deletes production but keeps its data for the next deploy; with `delete_data`, deletes the data too. |

See [Running a contest](#running-a-contest) for how they fit together.

## Before the first production deploy

The workflows create almost everything, but they assume the items below already exist. Do them once,
in the AWS account and region (`us-east-2`) that will host production. The wildcard
certificate stack (`02-domain`) and the web ACL stack (`03-firewall`) are the only ones
deployed in `us-east-1`, because CloudFront only accepts certificates and web ACLs from
that region.

### 1. Check the AWS account

- Use a dedicated AWS account, or one with no existing `forseti-production-*` resources.
- The stack creates a VPC with two public and two private subnets in two availability
  zones, a NAT gateway per zone, an Application Load Balancer, the Core service on
  Fargate (`CoreMinCount` to `CoreMaxCount` tasks), an Auto Scaling group of Autojudge
  EC2 hosts (`AutojudgeMinCount` to `AutojudgeMaxCount`), an Aurora PostgreSQL
  Serverless v2 cluster (a writer and a reader), a two-node Redis replication group, and
  CloudFront distributions, plus a CloudWatch RUM app monitor and a Cognito identity
  pool for the webapp's telemetry, and scheduled Lambda functions in the VPC. Make sure
  the account has quota for them: VPCs, Elastic IPs (two, for the NAT gateways), NAT
  gateways, Application Load Balancers, Fargate On-Demand vCPUs (`CoreMaxCount` × 2),
  and running On-Demand Standard vCPUs (`AutojudgeMaxCount` × 2 for the default
  `c7i.large`; new accounts often start with fewer, so request an increase before the
  first contest). See [Sizing and cost](#sizing-and-cost) for what it costs.
- The stack also creates security services with a small monthly cost: an AWS WAF web
  ACL on `api.<domain>` (about $5 per web ACL, $1 per rule, four or five rules, and
  $0.60 per million requests), four Secrets Manager secrets ($0.40 each), a CloudTrail
  trail of management events (the first trail is free; its bucket keeps 90 days of logs),
  GuardDuty (a 30-day free trial, then a few dollars per month for an account this size),
  an IAM Access Analyzer for external access, and a monthly cost budget (both free).
  Check that the account's plan offers WAF, GuardDuty, and CloudTrail before the first
  deploy. A region allows only one GuardDuty detector and one account Access Analyzer:
  if the account already has them, set `CFN_GuardDutyEnabled=false` or
  `CFN_AccessAnalyzerEnabled=false` in the `env` of the `infrastructure` job of Deploy Production.
- Packer builds the AMI in the region's **default VPC** with a temporary `t3.small`.
  If the default VPC was deleted, recreate it
  (`aws ec2 create-default-vpc --region us-east-2`).

### 2. Create the hosted zone and delegate the domain

The stack serves the webapp on `*.<domain>`, and Core on `api.<domain>`, and adds `db.<domain>` and
`cache.<domain>` records. The domain is `CFN_DomainName` in the Deploy Production workflow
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

The workflows authenticate with the access keys of a dedicated IAM user:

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
   add maintainers as **Required reviewers**. Only the jobs of the four production
   workflows that use AWS run in that environment, so no other workflow can read the
   keys, and each of those jobs waits for a reviewer's approval. Allow `main` in
   **Deployment branches and tags** (the workflows run from it and check out the release
   tag themselves).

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

### 4. Validate the configuration

Run the same checks as CI from the repository root (no AWS credentials needed):

```bash
pip install cfn-lint
cfn-lint infrastructure/production/stacks/*.yaml deployment/production/stacks/*.yaml
shellcheck -x infrastructure/production/scripts/*.sh deployment/production/scripts/*.sh
```

Optionally, with read credentials for the account (plus permission to create and delete
change sets on the `forseti-production-*` stacks), preview what the infrastructure part
of the next Deploy Production run would change in a deployed stack. It creates a change
set, prints it, and deletes it:

```bash
CFN_DomainName=forsetijudge.com CFN_HostedZoneId=<zone id> \
  infrastructure/production/scripts/plan-stack.sh 10-core
```

Do not deploy from a workstation; the workflows do it.

### 5. Prepare the release

- The release tag becomes `app_version` and the tag of every ECR image and sandbox
  image, so use a valid Docker tag such as `v1.0.0`.
- Make sure the `main` branch checks (`check-core`, `check-autojudge`, `check-webapp`,
  `check-infrastructure`, `check-deployment`) and the regression tests pass for the commit being released.
- Review Flyway migrations in `applications/core/src/main/resources/migration`. They run
  against the production database before the new Core version starts, so on the first
  deploy they create the whole schema.

Publishing a release does not deploy it.

### 6. Deploy

Run **Deploy Production** from the Actions tab (**Run workflow**, on `main`). It runs
these jobs; each one that uses the AWS credentials waits for a reviewer's approval:

1. `prepare` resolves the release, and `infrastructure` deploys `00-data` to `15-audit`
   from `main`. The first run takes the longest, because it creates the Aurora cluster,
   the ElastiCache replication group, the NAT gateways, and the CloudFront
   distributions.
2. `build-ami` (Packer, in parallel with `infrastructure`) and `build-images` (once the
   ECR repositories exist) build the release; ECR tags are immutable, so images that
   already exist are not built again.
3. `deploy` deploys the Core, Autojudge, and functions stacks and uploads the webapp.

From nothing, a run takes about an hour (my estimate; it depends mostly on Aurora, the
snapshot restore, CloudFront, and Packer). Watch the Packer step and the stack
deployments in particular; the CloudFormation console shows the events of a failed
stack. A failed run can be re-run from the Actions tab.

Infrastructure changes are deployed the same way, with the release already running.
They must keep working with the deployed release until its stacks are deployed again,
which happens in the same run.

### If a deployment fails

When the `infrastructure` or `deploy` job of **Deploy Production** fails or is
cancelled, its last step (**Roll back deployed stacks**) restores every stack that job
had updated to its template and parameters from before the
run, in reverse order. CloudFormation already rolled back the stack that failed. The
rollback leaves some things as they are:

- Stacks created for the first time in the run stay in place. The next run updates them,
  or deletes and creates again a stack whose creation failed.
- Flyway schema changes are not undone, so the previous release must still work with the
  new schema.
- Images and the Autojudge AMI stay in ECR and EC2.
- Webapp files already uploaded to S3 stay there.

A failed `deploy` job does not roll back the infrastructure. If the rollback step fails,
it lists the stacks it could not restore. Correct them from the CloudFormation console
before running Deploy Production again. Re-running
a release is a retry, not a rollback to the previous version.

### Rolling back to the previous release

Run **Deploy Production** with the previous release's tag as `release`. Its images are
already in ECR, so they are not built again; its Autojudge AMI is built again.

Flyway migrations are forward-only: the rollback does not revert schema changes made by
the deleted release, so the previous version must still work with the current schema.
Revert incompatible database changes manually before rolling back.

## After the first deploy

- Read the generated passwords from Secrets Manager; Destroy Production keeps them
  (in `00-data`) unless it deletes the data. The root password signs in to the webapp
  as `root`:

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
  status badge polls. The ALB health checks reach the Core tasks directly.
- The AWS WAF web ACL of `api.<domain>` (`03-firewall`) answers 429 to an IP address
  that sends more than `CoreSignInRateLimit` sign-in requests (`POST` to a path ending
  in `:sign-in`) or more than `CoreRateLimit` API requests in 5 minutes, and blocks
  requests matched by the AWS managed IP reputation and known bad inputs rule groups. A
  contest venue puts many contestants behind one public IP: before an on-site contest,
  add the venue's address to `CoreAllowedIpCidrs` (for example
  `CFN_CoreAllowedIpCidrs=203.0.113.10/32` in the `env` of the `infrastructure` job of Deploy Production) or raise the
  limits. Blocked requests appear in the web ACL's sampled requests and in the
  CloudWatch `AWS/WAFV2` metrics (in `us-east-1`).
- Everything in the private subnets is spread over two availability zones, and each
  zone reaches the internet and the AWS APIs through its own NAT gateway (S3 through
  the gateway endpoint). At contest capacity, one zone failing leaves the other
  working: Core runs at least two tasks spread over both, Aurora promotes the reader in
  the other zone when the writer fails (about 30 seconds of failed queries), and
  ElastiCache promotes the replica when the primary fails. At idle capacity there is
  one Core task and no database reader, so a failure means minutes of downtime.
- The capacity that changes around a contest is set by **Scale Up Production** and
  **Scale Down Production**, whose inputs default to these values; later deploys keep
  it, and a deploy from nothing starts at the idle values (the template defaults):

  | Parameter | Stack | Idle | Contest |
  | --- | --- | --- | --- |
  | `CoreMinCount`, `CoreMaxCount` | `deployment-01-core` | `1`, `2` | `2`, `6` |
  | `AutojudgeMinCount`, `AutojudgeMaxCount` | `deployment-02-autojudge` | `1`, `2` | `2`, `20` |
  | `CoreDBMinCapacity`, `CoreDBMaxCapacity` | `07-storage` | `0.5`, `4` (ACUs) | `4`, `16` |
  | `CoreDBReaderEnabled` | `07-storage` | `false` | `true` |

  The other parameters are overridden with `CFN_<name>` in the `env` of the job of
  **Deploy Production** that deploys the stack (`infrastructure` or `deploy`); see the
  [production deployment guide](https://claude.ai/artifact/QeWMH1reeiSq1gV5RTRNkc) for
  how each fleet scales:

  | Parameter | Stack | Default |
  | --- | --- | --- |
  | `CoreCacheNodeType` | `07-storage` | `cache.t4g.medium` |
  | `CoreTaskCpu`, `CoreTaskMemory` | `deployment-01-core` | `2048`, `4096` (MiB) |
  | `AutojudgeInstanceType` | `deployment-02-autojudge` | `c7i.large` |
  | `AutojudgeTaskMemory` | `deployment-02-autojudge` | `384` (MiB) |
  | `AutojudgeDesiredSubmissionsByInstance` | `deployment-02-autojudge` | `3` |
  | `CoreCloudFrontPriceClass` | `10-core` | `PriceClass_100` |
  | `WebappCloudFrontPriceClass` | `12-webapp` | `PriceClass_100` |
  | `CoreSignInRateLimit`, `CoreRateLimit` | `03-firewall` | `1000`, `5000` |
  | `CoreAllowedIpCidrs` | `03-firewall` | empty |
  | `CoreDBBackupRetentionDays` | `07-storage` | `7` |
  | `Core5xxThreshold` | `14-alarms` | `10` (in 5 minutes) |
  | `CoreLatencyThresholdSeconds` | `14-alarms` | `2` (p95) |
  | `SubmissionAgeThresholdSeconds` | `14-alarms` | `600` |
  | `MonthlyBudgetUsd` | `15-audit` | `200` (production left running at idle capacity goes over it) |
  | `TrailRetentionDays` | `15-audit` | `90` |

  Each Core Fargate task gets `CoreTaskCpu` CPU units and `CoreTaskMemory` MiB, a valid
  Fargate combination, shared by ADOT, the migration, and Core, whose JVM sizes its heap
  to 65% of it (`-XX:MaxRAM=<CoreTaskMemory>m -XX:MaxRAMPercentage=65`). Keep at least 2
  vCPUs: with one, the JVM uses the serial garbage collector. Core scales between
  `CoreMinCount` and `CoreMaxCount` tasks to keep their average CPU at 60%; each task
  opens up to 20 database connections (`DB_MAX_POOL_SIZE`), within the
  `max_connections` that Aurora derives from `CoreDBMaxCapacity`. Autojudge runs one
  task per host, reserving `AutojudgeTaskMemory` MiB for ADOT and the worker, which
  judges one submission at a time; one sandbox of up to 1152 MiB (the 1024 MB problem
  memory limit plus 128 MB) runs beside it, outside the task reservation, so ECS does
  not account for it. An Autojudge host must be x86_64 (the Packer AMI) and fit about
  200 MiB for the OS, Docker, and the ECS agent, the task, and the sandbox: 2 GiB with
  the defaults. The problem memory limit (`PROBLEM_MEMORY_LIMIT_MAX_MB` in Core and the
  webapp) is not a stack parameter: lower it before choosing an Autojudge host with
  less memory. The default `c7i.large` has fixed performance, so running times do not
  depend on CPU credits; burstable Autojudge types (`t2`, `t3`, `t3a`) run with
  unlimited CPU credits. Aurora Serverless v2 scales each instance between
  `CoreDBMinCapacity` and `CoreDBMaxCapacity` ACUs (about 2 GiB of memory each) without
  interruption; changing `CoreCacheNodeType` replaces the cache nodes one at a time,
  with a failover. The CloudFront price classes (`PriceClass_100`, `PriceClass_200`, or
  `PriceClass_All`) choose the edge locations of `api.<domain>` and `*.<domain>`:
  `PriceClass_100` only uses North America and Europe, so users elsewhere get higher
  latency.
- Container output (Core, the Flyway migration, Autojudge, and their ADOT collector
  sidecars) goes to CloudWatch Logs, in the log groups `/ecs/forseti-production-core`
  and `/ecs/forseti-production-autojudge`, kept for 7 days:

  ```bash
  aws logs tail /ecs/forseti-production-core --region us-east-2 --follow
  ```

- The Aurora cluster (`forseti-production-core-db-cluster`) is encrypted at rest, has
  deletion protection, keeps automated backups for `CoreDBBackupRetentionDays`, and
  keeps 7 days of Performance Insights (free) to find slow queries. `db.<domain>`
  points to its writer endpoint. The cache is encrypted at rest and in transit and
  requires the AUTH token in the `forseti-production-cache-auth-token` secret, which
  ECS injects into Core as `REDIS_PASSWORD`. Autojudge host volumes are encrypted, and
  the hosts only accept IMDSv2 with a hop limit of 1, so containers in bridge mode
  cannot read the instance role credentials. The ECR repositories have immutable tags and scan images on push; see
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
  | `core-db-cpu-alarm` | Database CPU above 80% for 15 minutes |
  | `core-db-capacity-alarm` | Database above 90% of `CoreDBMaxCapacity` for 15 minutes: raise it |
  | `core-cache-cpu-alarm`, `core-cache-memory-alarm` | A cache node's engine CPU above 80% or memory above 90% for 15 minutes |
  | `autojudge-host-cpu-alarm` | The average CPU of the Autojudge hosts above 85% for 15 minutes |
  | `autojudge-host-memory-alarm` | An Autojudge host above 90% of its memory for 15 minutes (the only metric that counts the sandboxes) |
  | `autojudge-host-disk-alarm` | An Autojudge host above 80% of its root volume |
  | `nat-port-allocation-alarm` | A NAT gateway could not allocate a source port |
  | `cleanup-uncommitted-attachments-errors-alarm` | A run of the function fails or times out |

  The host alarms read the `CWAgent` metrics of the CloudWatch agent that every
  Autojudge host runs (CPU, memory, and root volume usage per Auto Scaling group);
  a host whose agent is not running sends no data and raises none. The CloudFront and
  WAF metrics are only in `us-east-1`, so they have no alarms.
- The `15-audit` stack records every management API call in the
  `forseti-production-audit-trail` CloudTrail trail (bucket
  `forseti-production-audit-trail-bucket`), runs GuardDuty and IAM Access Analyzer, and
  sends budget alerts (80% of actual or 100% of forecasted `MonthlyBudgetUsd`) and
  GuardDuty findings of severity 7 or more to the alerts topic of `14-alarms`.

## Running a contest

Production does not need to exist between contests. A typical contest day:

1. **A few hours before** (at least two): run **Deploy Production**. It creates
   production at idle capacity in about an hour, with the data of the last teardown:
   the database is restored from its snapshot, and the core bucket and the passwords
   were kept. Sign in and check the contest.
2. **About an hour before**: run **Scale Up Production**. Adding the database reader
   takes about 10 minutes; the other changes take a few.
3. **After the contest** (and the results): run **Scale Down Production**.
4. **Some hours later**: run **Destroy Production** (without `delete_data`) to tear
   production down and keep its data.

Settings that are not capacity, like the venue's IP address in `CoreAllowedIpCidrs`,
go in the `env` of Deploy Production before step 1. Running Deploy Production again
while production is up (for example for a new release) keeps the capacity set by the
last scale workflow.

## Destroying production

Run **Destroy Production** from the Actions tab (**Run workflow**). It runs
[destroy-all.sh](production/scripts/destroy-all.sh), which:

1. Deletes the deployment stacks (`deployment-03-functions` to `deployment-01-core`),
   then the infrastructure stacks in reverse order (`15-audit` to `01-params`), skipping
   stacks that do not exist, so a failed run can simply be re-run. Before deleting
   `deployment-02-autojudge`, it removes the scale-in protection that ECS sets on the
   Autojudge hosts. Secrets of deleted stacks are deleted without a recovery window, so
   the next deploy can create them again.
2. Deletes the ECR images and empties the webapp bucket before deleting them. It stops
   the CloudTrail trail and empties its bucket, and turns off the deletion protection
   of the Aurora cluster. Aurora takes a final snapshot when the cluster is deleted
   (`DeletionPolicy: Snapshot`).
3. Deregisters the autojudge AMIs built by Packer and deletes their snapshots.

By default (type `destroy forseti-production` as confirmation) it is a **teardown**
that keeps the data for the next **Deploy Production**:

- The `00-data` stack is kept: the core bucket (submissions, attachments, and contest
  exports) and the root and database passwords.
- The newest database snapshot (the final one) is recorded in the SSM parameter
  `forseti-production-data-core-db-snapshot-identifier`. The next deploy creates
  `07-storage` from it, so the database comes back as it was. The three newest
  snapshots are kept and older ones are deleted. To restore an older one, put its
  identifier in the parameter before deploying.
- Lost: the logs (CloudWatch and CloudTrail), the cache (users sign in again), and the
  images and AMIs, which the next deploy builds again.

With `delete_data` (type `destroy forseti-production and its data`), it also empties the
core bucket, deletes `00-data` and the snapshot record, and the next deploy starts with
an empty database and new passwords. The Aurora snapshots are still kept: delete them
from the RDS console once they are no longer needed.

The hosted zone and the GitHub releases are always kept.

## Sizing and cost

Production has two capacities, set by the scale workflows (see the table above): idle,
for the hours around a contest, and contest, sized for up to 500 members (contestants
plus staff) with every component in two availability zones. Approximate On-Demand
prices in `us-east-2` (my estimates; check them in the
[AWS Pricing Calculator](https://calculator.aws/)), before data transfer and request
charges:

| Component | Idle | Contest |
| --- | --- | --- |
| NAT gateways (2) | 0.09 USD/h | 0.09 USD/h, plus 0.045 USD per GB |
| Application Load Balancer | 0.02 USD/h | 0.02 USD/h, plus LCUs |
| Core on Fargate (2 vCPU, 4 GiB, 0.10 USD/h a task) | 1 task: 0.10 USD/h | 2 to 6 tasks: 0.20 to 0.60 USD/h |
| Aurora Serverless v2 (0.12 USD/h an ACU) | writer at 0.5 ACU: 0.06 USD/h | writer and reader at 4 to 16 ACUs: 0.96 to 3.84 USD/h |
| ElastiCache `cache.t4g.medium` (2 nodes) | 0.13 USD/h | 0.13 USD/h |
| Autojudge `c7i.large` (0.09 USD/h a host) | 1 host: 0.09 USD/h | 2 to 20 hosts: 0.18 to 1.80 USD/h |
| WAF, Secrets Manager, CloudWatch, GuardDuty | about 0.03 USD/h | about 0.03 USD/h, plus X-Ray traces and logs |
| **Total** | **about 0.50 USD/h** | **about 2.50 USD/h typical, 6.50 USD/h at most** |

A contest day as in [Running a contest](#running-a-contest), with five idle hours and six
at contest capacity, costs about 20 to 25 USD, plus about 5 USD of X-Ray traces and
logs. Torn down, production costs about 2 USD a month (the hosted zone, the two kept
secrets, and the core bucket and database snapshots, at about 0.02 USD per GB-month).
Left at idle capacity it would cost about 370 USD a month.

How the contest capacity absorbs 500 members:

- **Core** keeps two tasks and adds up to `CoreMaxCount` (6) when their average CPU
  passes 60%. Live updates use SSE, one long-lived connection per open page; the tasks
  share their events through Redis, so a member can reach any task.
- **Autojudge** judges one submission per host and keeps
  `AutojudgeDesiredSubmissionsByInstance` (3) submissions per host, up to
  `AutojudgeMaxCount` (20) hosts. A host takes 2 to 3 minutes to start, so raise
  `AutojudgeMinCount` in Scale Up Production for a contest whose problems have long
  time limits or many tests; 20 hosts need 40 vCPUs of EC2 quota.
- **The database** scales between `CoreDBMinCapacity` and `CoreDBMaxCapacity` by
  itself; the contest minimum (4 ACUs) keeps a warm buffer cache.
- **WAF** limits every IP address to `CoreRateLimit` requests in 5 minutes. At an
  on-site contest all members share the venue's public IP, so add it to
  `CoreAllowedIpCidrs` before the contest.
