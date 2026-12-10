# Production deployment

This page describes how the production CloudFormation stacks
(`infrastructure/production/stacks/`) run Core, Autojudge, and the scheduled functions on AWS. For the
system overview, see [Architecture](architecture.md); for stack dependencies,
operating procedures, and known limitations, see the
[infrastructure guide](https://github.com/leonfoliveira/forseti/blob/main/infrastructure/README.md).
Telemetry is described in [Telemetry](telemetry.md).

## Core

The production CloudFormation stacks (`infrastructure/production/stacks/`) deploy
a VPC with two public and two private subnets in two availability zones. The public
subnets hold only the Core Application Load Balancer and a NAT instance;
Core, Autojudge, the database, and the cache run in the private subnets, whose outbound
traffic goes through the NAT instance (S3 through a gateway endpoint).

Core runs on ECS with the EC2 launch type, through a capacity provider backed by an
Auto Scaling group of `CoreInstanceType` hosts (default `t3.small`) in the private
subnets. Each task reserves 2048 CPU units and `CoreTaskMemory` MiB (default 1792; the
JVM heap gets 65% of it), so a 2-vCPU host runs one task. The ALB in
the public subnets forwards to the tasks' dynamic host ports and checks
`/actuator/health`; a CloudFront distribution in front of it serves the API over HTTPS
without caching, and the ALB only accepts traffic from CloudFront. The number of tasks
follows a target tracking policy on the service's average CPU (70%), between
`CoreMinCount` (default 1; `0` only while production is paused) and `CoreMaxCount` (default 2, at least 2), and the capacity
provider adds and removes hosts to fit them. Deployments start the new task before
stopping the old one, so they need a second host. Because SSE messages fan out through
Redis pub/sub, any task can serve any client. A second CloudFront distribution, in the `12-webapp`
stack, serves the webapp from its private S3 bucket. The `10-core` stack takes the `CoreImage` and
`CoreMigrationImage` repositories from `06-repositories`, and the deployment pipeline
supplies the release tag (`AppVersion`).

The `01-params` stack generates the root password into the
`forseti-production-root-password` Secrets Manager secret, which Core reads at sign-in
through the SSM `/aws/reference/secretsmanager/` path, and the database password into
`forseti-production-db-password`, which ECS injects into Core and the migration when
tasks start; it does not rotate. The database is encrypted at rest and has deletion
protection. The cache requires TLS and the AUTH token in
`forseti-production-cache-auth-token`, which ECS injects into Core as
`REDIS_PASSWORD`. Core schedules auto freezes with EventBridge
Scheduler. Core sends traces, metrics and logs to the ADOT collector sidecar in its
task, which forwards them to X-Ray and CloudWatch (see
[AWS telemetry stack](telemetry.md#aws-telemetry-stack)); its console logs go to the
`/ecs/forseti-production-core` log group.

The Core task runs a Flyway `migration` container that must finish successfully before
the `core` container starts, on a Core host, whose security group the database
already allows. Its logs are in the `migration/` streams of the Core log group. Keep
migrations compatible with the running Core version, because they are applied before
the new task serves traffic.
The stack is served on the domain set by `CFN_DomainName` in the workflows
(`forsetijudge.com`), whose Route 53 public hosted zone is created once outside
CloudFormation. A wildcard ACM certificate (`*.<domain>`, in `us-east-1`) covers every
subdomain, and each public endpoint has its own CloudFront distribution that
terminates HTTPS and forwards to its origin over HTTP:

| Name | Serves |
| --- | --- |
| `*.<domain>` | The webapp, from S3. Any subdomain without its own record. |
| `api.<domain>` | Core (port 80 on the ALB). |
| `db.<domain>` | CNAME to the RDS endpoint, only reachable from the VPC. |
| `cache.<domain>` | CNAME to the ElastiCache node, only reachable from the VPC. |

The webapp is built with `VITE_API_URL=https://api.<domain>`, so it calls Core
cross-origin, with `VITE_WEBAPP_URL=https://www.<domain>`, its own address, used
for the contest link and QR code of the About page, and with the CloudWatch RUM app monitor and identity pool of the
telemetry stack (`VITE_RUM_*`). Core runs with `COOKIE_SECURE=true` and
`COOKIE_DOMAIN=<domain>`, which issues `Secure`, `SameSite=None` cookies shared by
every subdomain, and `ALLOWED_ORIGINS=https://*.<domain>`, which only lets HTTPS
pages under the domain make credentialed requests. Each entry of
`ALLOWED_ORIGINS` is an origin pattern, so a `*` subdomain wildcard is accepted.
Core has no public address: the ALB security group only allows the CloudFront
origin-facing prefix list, and the ALB only forwards requests carrying the
`X-Origin-Verify` header that the `api.<domain>` distribution adds (the
`forseti-production-core-origin-secret` secret); anything else gets 403, and
`/actuator` paths are not served publicly, except `/actuator/health` (it shows no
details), which the README status badge polls. Both distributions add the CloudFront
managed security headers (HSTS, `X-Content-Type-Options`, `X-Frame-Options`,
`Referrer-Policy`).

Rate limiting is done by AWS WAF, not by Core: the `03-firewall` stack (in `us-east-1`)
attaches a web ACL to the `api.<domain>` distribution that answers 429 to an IP
address above `CoreSignInRateLimit` sign-in requests (default 100) or
`CoreRateLimit` API requests (default 5000) in 5 minutes, and applies the AWS managed
IP reputation and known bad inputs rule groups. Addresses in `CoreAllowedIpCidrs`,
such as a contest venue's public IP, skip every rule.

The `14-alarms` stack owns the alerts SNS topic, which emails the `ALERT_EMAIL` GitHub
variable, and CloudWatch alarms on Core (no healthy target, 5XX responses, latency,
CPU, and memory), Autojudge (a stalled `submission-queue` and submissions that failed
to be judged), the dead-letter queues, the database, the cache, the NAT instance, and
the scheduled functions. Pausing production disables their actions.

The `15-audit` stack keeps a CloudTrail trail of management events, runs GuardDuty
and IAM Access Analyzer, and sends budget alerts and high-severity GuardDuty findings
to the alerts topic.

## Autojudge

The `11-autojudge` stack deploys Autojudge to a separate ECS cluster backed by an
Auto Scaling group of `AutojudgeInstanceType` hosts (default `t3.small`) in the private
subnets, which reach AWS through
the NAT instance; their security group allows no inbound traffic. ECS on EC2
lets the tasks mount the host Docker socket. Tasks mount `/var/run/docker.sock` and
`/tmp`, consume `submission-queue`, publish to `submission-judged-queue`, and read/write
`attachments/*` in the Core bucket. There is no public listener. Tasks send their
telemetry to the ADOT collector sidecar in the task, and their console logs go to the
`/ecs/forseti-production-autojudge` log group.

The stack requires `AutojudgeAmiId`, which the production deployment workflow
(`.github/workflows/deploy-production.yaml`) supplies after building the AMI with
Packer. The workflow runs when a release is published (or manually, to redeploy the
latest release): it deploys the stacks up to the ECR repositories, pushes the Core,
migration, and Autojudge images tagged with the release tag (`AppVersion`), builds the
AMI, and deploys the remaining stacks with `infrastructure/production/scripts/deploy-stack.sh`.
The AMI is a custom x86_64 ECS-optimized AMI
(Amazon Linux 2023) with Docker, the ECS agent, and these images:
`forseti-sb-cpp17`, `forseti-sb-java21`, `forseti-sb-node22`, and
`forseti-sb-python312`, all tagged with the application version (`AppVersion`),
which is the tag Autojudge runs. `infrastructure/production/packer/autojudge.pkr.hcl`
builds them with `applications/autojudge/sandboxes/build.sh` and clears the ECS
agent state:

```bash
cd infrastructure/production/packer
packer init .
packer build -var app_version=<version> .
```

Retain the ECS-optimized boot ordering so that ECS starts
after cloud-init, do not preconfigure a cluster, and use `/dev/xvda` for the
root filesystem. Boot checks all four images before registering the host.

Autojudge autoscales on the size of `submission-queue`. A CloudWatch alarm
computes `ceil((visible + in-flight messages) / AutojudgeDesiredSubmissionsByInstance)`
every minute and, while it is above zero, an Application Auto Scaling step policy sets
the service to that many tasks, between `AutojudgeMinCount` (default `1`, so
one instance always runs; with `0`, the first submission waits for a host to start) and `AutojudgeMaxCount` (default `2`, at least `2`, at most `20`, one policy
step per task). A second alarm returns the service to `AutojudgeMinCount` after five
minutes without messages. Scaling in never stops a submission being judged: each worker
receives one message at a time and, while it judges it, turns on ECS task scale-in
protection through the ECS agent (`$ECS_AGENT_URI/task-protection/v1/state`, for at
most 120 minutes), so ECS only stops idle tasks and waits for busy ones to finish,
during scale-in and deployments alike. When a task is stopped anyway, Gunicorn waits up
to 110 seconds (`graceful_timeout`, within the container's 120-second `StopTimeout`) for
the worker to finish the current submission. An ECS capacity provider with managed scaling adds and removes
the EC2 hosts (one task per host, `distinctInstance`) and protects hosts with running
tasks from scale-in. Tasks only run on hosts built from the current `AutojudgeAmiId`
(`memberOf(attribute:ecs.ami-id == ...)`), so after a release the capacity provider
launches hosts with the new sandbox images and scales in the old ones. With the
default `t3.small` (2 GiB of memory), sandbox containers are started
through the Docker socket, outside the ECS task reservation, so the memory is
split between the OS, ECS agent and Docker (about 200 MiB), the autojudge task
(`AutojudgeTaskMemory`, default 384 MiB: ADOT 128 MiB plus the worker, which
judges one submission at a time),
and one sandbox of at most 1152 MiB. That sandbox gets the problem memory limit,
capped at 1024 MB, plus 128 MB of headroom for isolate and compilers. The cap
(`PROBLEM_MEMORY_LIMIT_MAX_MB` in Core and the webapp) assumes a 2 GiB host:
lower it before choosing a smaller `AutojudgeInstanceType`, because ECS does not
account for the sandbox and an oversized one would exhaust the host's memory.

Isolate runs in control group mode: the problem memory limit caps the memory
the submission actually uses (`--cg-mem`), not its address space, so the Java
and Node runtimes can start and use the whole limit. The Java heap and the
Node old space are sized from the limit, a control group out-of-memory kill is
reported as memory limit exceeded, and peak memory is the control group peak.
Standard output and error go to files limited to 10 MB each; larger output is
a runtime error. Time limits are CPU time, capped at 10000 ms, with one extra
second of wall time. Burstable instances (`t2`, `t3`, `t3a`) use unlimited CPU credits so that sustained
judging is not throttled to the burstable baseline, which would distort time
measurements; sustained use above the baseline is billed.

Docker socket access grants host-level control, so never place other workloads
or secrets on these instances. Deployments keep at least half of the tasks
(`MinimumHealthyPercent: 50`), so they also work when the fleet is at
`AutojudgeMaxCount`: ECS stops idle old tasks first and waits for protected tasks to
finish their submission. Only a host failure interrupts a submission, and its message returns to SQS for
retry after the visibility timeout. This configuration has not been runtime-certified
on your custom AMI.

## Scheduled functions

The `13-functions` stack deploys the scheduled AWS Lambda functions of
`applications/functions/`. They all run from one container image
(`forseti-functions`, tagged with the release tag), which the deploy workflow builds for
`linux/amd64`; each function selects its handler through its image command. The
functions run in the private subnets with the `forseti-production-functions-sg`
security group, which allows HTTPS out (Secrets Manager through the NAT instance, S3
through the gateway endpoint) and PostgreSQL to the database. They read the database
password from the `forseti-production-db-password` secret at run time and connect over
TLS, verifying the server certificate against the Amazon RDS CA bundle in the image.

EventBridge Scheduler invokes each function asynchronously from the
`forseti-production-functions` schedule group. Functions are not retried on failure;
they are idempotent, and the next run picks up what a failed run left. While
production is paused, `pause.sh` disables the schedules of the group and `resume.sh`
enables them again.

| Function | Schedule | Behavior |
| --- | --- | --- |
| `forseti-production-cleanup-uncommitted-attachments` | Daily, 01:00 UTC | Deletes `attachments/<id>` from the Core bucket for every attachment with `is_commited = false` last updated more than an hour ago. Objects that do not exist are skipped. The attachments whose object was deleted or missing are then soft deleted (`deleted_at` set) with a Hibernate Envers revision in `revinfo` and `attachment_aud`, unless Core committed them meanwhile. Attachments whose object could not be deleted are logged and kept for the next run, without failing it. |
