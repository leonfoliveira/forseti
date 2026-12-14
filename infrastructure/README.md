# Forseti infrastructure

The AWS CDK app (and a Packer template) of the AWS production environment using a
**Free Tier** account, plus the Docker Compose stacks used for development and regression tests.
See [AGENTS.md](AGENTS.md) for conventions and the layout.

## Before the first production deploy

Production deploys run from `.github/workflows/deploy-production.yaml` when a GitHub
release is published, or manually (**Run workflow** in the Actions tab) to redeploy the
latest release. The workflow creates almost everything (images, AMI, database, hosts,
webapp), but it assumes the items below already exist. Do them once, in the AWS account
and region (`us-east-2`) that will host production. Production is two CloudFormation
stacks: `forseti-production` in `us-east-2`, and `forseti-production-edge` in
`us-east-1` with the wildcard certificate and the web ACL, because CloudFront only
accepts certificates and web ACLs from that region.

### 1. Check the AWS account

- Use a dedicated AWS account, or one with no existing `forseti-production-*` resources.
- The stack creates a VPC with two public and two private subnets, a NAT instance, an
  Application Load Balancer, two Auto Scaling groups of EC2 hosts (Core: 1 to
  `coreMaxCount`; Autojudge: `AutojudgeMinCount` to `autojudgeMaxCount`), a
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
  if the account already has them, set `guardDutyEnabled` or `accessAnalyzerEnabled`
  to `false` in the context of
  [production/cdk.json](production/cdk.json).
- Packer builds the AMI in the region's **default VPC** with a temporary `t3.small`.
  If the default VPC was deleted, recreate it
  (`aws ec2 create-default-vpc --region us-east-2`).

### 2. Create the hosted zone and delegate the domain

The stack serves the webapp on `*.<domain>`, and Core on `api.<domain>`, and adds `db.<domain>` and
`cache.<domain>` records. The domain is `domainName` in
[production/cdk.json](production/cdk.json) (`forsetijudge.com`). The deploy
and plan scripts look up its Route 53 public hosted zone and pass its ID to the CDK app,
which does not create it: destroying and recreating a zone would give it new name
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

### 3. Bootstrap CDK and give GitHub Actions AWS credentials

The workflows authenticate with the access keys of dedicated IAM users (GitHub OpenID
Connect federation is not available in the AWS free tier plan), which deploy through the
roles of the CDK bootstrap:

1. Create the permissions boundary of the stack roles: an IAM policy named exactly
   `forseti-permissions-boundary`, from
   [permissions-boundary.json](production/policies/permissions-boundary.json). Every role the
   stacks create carries it, so a role can never do more than the boundary allows (no IAM
   changes, only the application services and the `forseti-production-*` buckets and
   roles). Create it by hand: the deployment cannot create, change, or delete it. When
   the file changes, update the policy (a new default version) before the next deploy.
2. Create a policy named `forseti-deploy-policy` from
   [deploy-policy.json](production/policies/deploy-policy.json). It is both the policy of the
   deploy user and the execution policy of the CDK bootstrap: what CloudFormation may do
   when it deploys the stacks.
3. Bootstrap CDK in both regions, with credentials of an administrator of the account,
   from `infrastructure/production` (after `npm ci`):

   ```bash
   ACCOUNT="$(aws sts get-caller-identity --query Account --output text)"
   npx cdk bootstrap "aws://$ACCOUNT/us-east-2" "aws://$ACCOUNT/us-east-1" \
     --qualifier forseti --toolkit-stack-name forseti-cdk-toolkit \
     --cloudformation-execution-policies "arn:aws:iam::$ACCOUNT:policy/forseti-deploy-policy"
   ```

   It creates the `forseti-cdk-toolkit` stack in each region: the bucket and the ECR
   repository (`cdk-forseti-container-assets-<account>-<region>`) the deploy pushes the
   templates and images to, and the `cdk-forseti-*` roles the CLI assumes. Run it again
   when a new CDK version asks for a newer bootstrap.
4. Create an IAM user for deployments, without console access, and attach
   `forseti-deploy-policy` to it.
5. Create an access key for the user (use case **Application running outside AWS**).
6. Create a GitHub environment named `production` (**Settings > Environments**), add the
   key as its environment secrets `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, and
   add maintainers as **Required reviewers**. Only the deploy and destroy jobs run in that
   environment, so no other workflow can read the keys, and each run waits for a
   reviewer's approval. Allow release tags (for example `v*`) and `main` in
   **Deployment branches and tags**.

The policy grants broad account-wide access to the infrastructure services and lets
the user assume the `cdk-forseti-*` roles, whose execution role has the same policy. It
can only create, change, and pass `forseti-production-*` roles that carry the
permissions boundary, and it cannot remove the boundary or change its policy, so the
keys cannot be used to create an administrator role. Still treat them as highly privileged: limit write
access to the repository to maintainers, protect tag creation so only they can publish a
release, and rotate the keys periodically and whenever they may have leaked. The
production workflows pin every action to a commit SHA; update the SHAs deliberately.

Set the repository variable `ALERT_EMAIL` (**Settings >
Secrets and variables > Actions > Variables**) to the address that receives the CloudWatch
alarms, the budget alerts, and the high-severity GuardDuty findings; after the first deploy, confirm the
subscription from the email AWS sends. Without it the alerts topic has no subscriber.
The plan workflow reads it too, so set it on the repository rather than on the
`production` environment.

**Plan Production Infrastructure** runs `cdk diff` on every push to `main` (and
manually): it compares the templates synthesized from the commit with the deployed ones,
with the deployed release and autojudge AMI, so it shows the changes the next release
would apply (images change when their sources changed). Nothing is deployed. It needs a
separate user that can only read:

1. Create another IAM user, without console access.
2. Create a policy using [plan-policy.json](production/policies/plan-policy.json) and attach it
   to the user. It only lets the user assume the CDK lookup role
   (`cdk-forseti-lookup-role-*`, with the AWS `ReadOnlyAccess` policy) and look up the
   stacks, the hosted zone, and the prefix list.
3. Create an access key for the user and add it as the repository secrets
   `AWS_PLAN_ACCESS_KEY_ID` and `AWS_PLAN_SECRET_ACCESS_KEY`.

The lookup role reads the whole account; restrict access to the plan keys and to the
workflow logs accordingly.

### 4. Validate the configuration

Run the same checks as CI (no AWS credentials needed); see
[production/README.md](production/README.md#commands) for the commands. With
credentials for the account, `production/scripts/plan.sh` (after `npm ci` in
`production/`) previews the changes to the deployed stacks, like the plan workflow.

Do not deploy from a workstation; the deploy workflow does it so that the AMI exists
first.

### 5. Prepare the release

- The release tag becomes the version the applications report and the tag of the
  sandbox images in the Autojudge AMI, so use a valid Docker tag such as `v1.0.0`.
- Make sure the `main` branch checks (`check-core`, `check-autojudge`, `check-webapp`,
  `check-infrastructure`) and the regression tests pass for the commit being released.
- Review Flyway migrations in `applications/core/src/main/resources/migration`. They run
  against the production database before the new Core version starts, so on the first
  deploy they create the whole schema.

### 6. Publish the release

Publishing the release starts **Deploy Production**. The first run takes longer than
later ones because it creates the RDS instance and the ElastiCache node. Runs are
serialized (`concurrency: deploy-production`), and a failed run can be re-run from the
Actions tab. To redeploy the latest release without publishing a new one, run
**Deploy Production** manually; it checks out and deploys the latest release's tag.
Watch the Packer step and the **Deploy stacks** step in particular: it builds the
images, then prints the CloudFormation events of each stack; the CloudFormation console
shows the events of a failed stack.

### If a deployment fails

CloudFormation rolls back the stack whose deploy failed, and `forseti-production` is only
deployed after `forseti-production-edge` succeeded. Nothing else is undone:

- When `forseti-production` fails, `forseti-production-edge` keeps its new version.
- A failure after the stacks are deployed (the webapp build or upload) leaves the new
  stacks in place.
- Flyway schema changes are not undone, so the previous release must still work with the
  new schema.
- Images and the Autojudge AMI stay in ECR and EC2, and Core hosts already replaced by the
  instance refresh keep running.
- Webapp files already uploaded to S3 stay there.

A stack whose first creation failed is deleted and created again by the next run. Correct
the cause, then re-run the failed job or publish another release. Re-running a release is
a retry, not a rollback to the previous version.

### Rolling back to the previous release

There is no rollback workflow. A manual run of **Deploy Production** deploys the latest
GitHub release, so to go back to the previous release:

1. Delete the latest release, keeping its tag (on the release page, or
   `gh release delete <tag> --repo leonfoliveira/forseti`, without `--cleanup-tag`).
   The previous release becomes the latest one.
2. Run **Deploy Production** from the Actions tab (**Run workflow**). It deploys the new
   latest release; its images are built again if the cleanup of a later deploy deleted
   them.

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
- The AWS WAF web ACL of `api.<domain>` (`Firewall`, in `forseti-production-edge`) answers 429 to an IP address
  that sends more than `coreSignInRateLimit` sign-in requests (`POST` to a path ending
  in `:sign-in`) or more than `coreRateLimit` API requests in 5 minutes, and blocks
  requests matched by the AWS managed IP reputation and known bad inputs rule groups. A
  contest venue puts many contestants behind one public IP: before an on-site contest,
  add the venue's address to `coreAllowedIpCidrs` (for example
  `"coreAllowedIpCidrs": "203.0.113.10/32"` in the context of
  [production/cdk.json](production/cdk.json)) and deploy, or raise the limits. Blocked requests appear in the web ACL's sampled requests and in the
  CloudWatch `AWS/WAFV2` metrics (in `us-east-1`).
- The NAT instance is a single host in one availability zone: if it stops, Core and
  Autojudge lose access to SQS, ECR, CloudWatch, and the other AWS APIs (S3 keeps
  working through the gateway endpoint). EC2 automatic recovery restarts it after a
  hardware failure.
- Capacity is set by the settings of the CDK app. Override them in the context of
  [production/cdk.json](production/cdk.json) and deploy; see the
  [production deployment guide](https://claude.ai/artifact/QeWMH1reeiSq1gV5RTRNkc) for
  how each fleet scales. `coreMinCount` and `autojudgeMinCount` only set the defaults of
  the `CoreMinCount` and `AutojudgeMinCount` stack parameters when the stack is created;
  later, **Resume Production** changes them, and deploys keep them.

  | Setting | Component | Default |
  | --- | --- | --- |
  | `natInstanceType` | `Network` | `t3.micro` |
  | `coreDbInstanceClass` | `Storage` | `db.t3.micro` |
  | `coreCacheNodeType` | `Storage` | `cache.t3.micro` |
  | `coreInstanceType` | `Core` | `t3.small` |
  | `autojudgeInstanceType` | `Autojudge` | `t3.small` |
  | `coreTaskMemory` | `Core` | `1792` (MiB) |
  | `autojudgeTaskMemory` | `Autojudge` | `384` (MiB) |
  | `coreMinCount`, `coreMaxCount` | `Core` | `1`, `2` |
  | `autojudgeMinCount`, `autojudgeMaxCount` | `Autojudge` | `1`, `2` |
  | `autojudgeDesiredSubmissionsByInstance` | `Autojudge` | `5` |
  | `coreCloudFrontPriceClass` | `Core` | `PriceClass_100` |
  | `webappCloudFrontPriceClass` | `Webapp` | `PriceClass_100` |
  | `coreSignInRateLimit`, `coreRateLimit` | `Firewall` | `1000`, `5000` |
  | `coreAllowedIpCidrs` | `Firewall` | empty |
  | `coreDbBackupRetentionDays` | `Storage` | `7` |
  | `core5xxThreshold` | `Alarms` | `10` (in 5 minutes) |
  | `coreLatencyThresholdSeconds` | `Alarms` | `2` (p95) |
  | `submissionAgeThresholdSeconds` | `Alarms` | `600` |
  | `coreDbFreeStorageThresholdBytes` | `Alarms` | `2147483648` (2 GiB) |
  | `monthlyBudgetUsd` | `Audit` | `100` |
  | `trailRetentionDays` | `Audit` | `90` |

  Core and Autojudge hosts must be x86_64 (the ECS-optimized and Packer AMIs). Change
  an instance type and its task memory together; the host memory comes from the
  instance type. Each Core task reserves 2048 CPU units and `coreTaskMemory` MiB, shared
  by ADOT, the migration, and Core, whose JVM sizes its heap to 65% of it
  (`-XX:MaxRAM=<coreTaskMemory>m -XX:MaxRAMPercentage=65`); it must fit the memory ECS
  registers on a host (a little less than the instance's, about 1.9 GiB on a
  `t3.small`), so a Core host needs at least 2 vCPUs. Autojudge runs one task per host,
  reserving `autojudgeTaskMemory` MiB for ADOT and the worker, which judges one
  submission at a time; one sandbox of up to 1152 MiB (the 1024 MB problem memory limit
  plus 128 MB) runs beside it, outside the task reservation, so ECS does not account for
  it. An Autojudge host must fit about 200 MiB for the OS, Docker, and the ECS agent,
  the task, and the sandbox: 2 GiB with the defaults. The problem memory limit
  (`PROBLEM_MEMORY_LIMIT_MAX_MB` in Core and the webapp) is not a setting of the CDK app: lower
  it before choosing an Autojudge host with less memory; burstable
  Autojudge types (`t2`, `t3`, `t3a`) run with unlimited CPU credits. Changing
  `coreDbInstanceClass` or `coreCacheNodeType` modifies the database or the cache in
  place, with a short interruption. The CloudFront price classes (`PriceClass_100`,
  `PriceClass_200`, or `PriceClass_All`) choose the edge locations of `api.<domain>` and
  `*.<domain>`: `PriceClass_100` only uses North America and Europe, so users elsewhere
  get higher latency.
- The Core and Autojudge hosts run the CloudWatch agent (baked into the Autojudge AMI,
  installed at boot on Core hosts), configured by the
  `forseti-production-telemetry-cloudwatch-agent-config` parameter. It sends their CPU
  (`cpu_usage_active`), memory (`mem_used_percent`), and root volume
  (`disk_used_percent`) usage to the `CWAgent` namespace, with only the
  `AutoScalingGroupName` dimension, which the host alarms read.
- Container output (Core, the Flyway migration, Autojudge, and their ADOT collector
  sidecars) goes to CloudWatch Logs, in the log groups `/ecs/forseti-production-core`
  and `/ecs/forseti-production-autojudge`, kept for 7 days:

  ```bash
  aws logs tail /ecs/forseti-production-core --region us-east-2 --follow
  ```

- The database is encrypted at rest, has deletion protection, and keeps automated
  backups for `coreDbBackupRetentionDays`; it is not Multi-AZ. The cache is encrypted at
  rest and in transit and requires the AUTH token in the
  `forseti-production-cache-auth-token` secret, which ECS injects into Core as
  `REDIS_PASSWORD`. Host volumes are encrypted, and the hosts only accept IMDSv2 with a
  hop limit of 1, so containers in bridge mode cannot read the instance role
  credentials. The images are in the ECR repository of the CDK bootstrap
  (`cdk-forseti-container-assets-<account>-us-east-2`), with immutable tags; each deploy
  deletes the images the stack no longer uses.
- The `Alarms` component owns the `forseti-production-alarms-topic` SNS topic, which
  emails `ALERT_EMAIL`, and CloudWatch alarms that notify it when they go into ALARM and
  back to OK:

  | Alarm (`forseti-production-...`) | Raised when |
  | --- | --- |
  | `core-unhealthy-alarm` | No healthy Core target behind the ALB for 3 minutes |
  | `core-5xx-alarm` | More than `core5xxThreshold` 5XX responses (Core or ALB) in 5 minutes |
  | `core-latency-alarm` | p95 response time above `coreLatencyThresholdSeconds` in 2 of 3 periods of 5 minutes |
  | `core-cpu-alarm`, `core-memory-alarm` | Core service CPU above 85% or memory above 90% for 15 minutes |
  | `core-host-cpu-alarm`, `autojudge-host-cpu-alarm` | Average CPU of the group's hosts above 85% for 15 minutes |
  | `core-host-memory-alarm`, `autojudge-host-memory-alarm` | A host of the group uses more than 90% of its memory for 15 minutes |
  | `core-host-disk-alarm`, `autojudge-host-disk-alarm` | A host of the group uses more than 80% of its root volume |
  | `autojudge-stalled-alarm` | The oldest `submission-queue` message is older than `submissionAgeThresholdSeconds` |
  | `autojudge-failed-submissions-alarm` | A submission failed to be judged 3 times and reached `submission-failed-queue` |
  | `submission-dlq-alarm`, `submission-judged-dlq-alarm`, `auto-freeze-dlq-alarm` | A dead-letter queue has messages |
  | `core-db-cpu-alarm`, `core-db-memory-alarm` | Database CPU above 80% or freeable memory under 100 MiB for 15 minutes |
  | `core-db-storage-alarm` | Database free storage under `coreDbFreeStorageThresholdBytes` |
  | `core-cache-cpu-alarm`, `core-cache-memory-alarm` | Cache engine CPU above 80% or memory above 90% for 15 minutes |
  | `nat-status-check-alarm` | The NAT instance fails its status checks for 3 minutes |
  | `cleanup-uncommitted-attachments-errors-alarm` | A run of the function fails or times out |

  The CloudFront and WAF metrics are only in `us-east-1`, so they have no alarms.
  `pause.sh` disables the actions of these alarms and `resume.sh` enables them again;
  the Autojudge scaling alarms are not among them.
- The `Audit` component records every management API call in the
  `forseti-production-audit-trail` CloudTrail trail (bucket
  `forseti-production-audit-trail-bucket`), runs GuardDuty and IAM Access Analyzer, and
  sends budget alerts (80% of actual or 100% of forecasted `monthlyBudgetUsd`) and
  GuardDuty findings of severity 7 or more to the alerts topic.

## Pausing production

To save costs while production is not used, run **Pause Production** from the Actions
tab and type `pause forseti-production` as confirmation. It runs
[pause.sh](production/scripts/pause.sh), which keeps every resource and its data and:

1. Disables the actions of the alarms that notify the alerts topic, which would report
   the stopped services.
2. Updates `forseti-production` with its deployed template and parameters, but
   `CoreMinCount` and `AutojudgeMinCount` set to `0`: every Core and Autojudge task
   stops and the capacity providers terminate the hosts.
3. Disables the schedules of the scheduled Lambda functions, which need the database,
   and stops the database and then the NAT instance.

The API is offline while paused (the webapp still loads, but its requests fail). The
cache, the ALB, CloudFront, WAF, the S3 buckets, the database storage, and the audit
services cannot be stopped and keep being billed. RDS starts a stopped database again
after 7 days, so the workflow also runs daily and stops the database again when
production is paused (`CoreMinCount` is `0`); it does nothing otherwise.

Run **Resume Production** to start the NAT instance and the database, enable the
function schedules, and set
`CoreMinCount` and `AutojudgeMinCount` back (inputs, default `1`); it waits until the
services are stable and enables the alarm actions again. **Deploy Production** refuses to run while production is paused.

## Destroying production

Run **Destroy Production** from the Actions tab (**Run workflow**) and type
`destroy forseti-production` as confirmation. It runs
[destroy-all.sh](production/scripts/destroy-all.sh), which:

1. Deletes `forseti-production` and then `forseti-production-edge`, skipping stacks
   that do not exist, so a failed run can simply be re-run. First, it removes the
   scale-in protection that ECS sets on the Auto Scaling group hosts, stops the
   CloudTrail trail, empties the buckets (submissions, attachments, the webapp, and the
   trail), and turns off the database deletion protection.
2. Deletes the images in the bootstrap repository.
3. Deregisters the autojudge AMIs built by Packer and deletes their snapshots.

The hosted zone, the CDK bootstrap stacks, and the GitHub releases are kept, so publishing a release
or running **Deploy Production** again recreates the stack, with new generated
passwords and an empty database.

RDS takes a final snapshot before the database is deleted (`RemovalPolicy.SNAPSHOT`;
CloudFormation names it after the stack). Restore it manually if the data is needed.
Snapshots are billed for
storage, so delete the final snapshot once it is no longer needed.
