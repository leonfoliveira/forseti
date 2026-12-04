# Infrastructure

Forseti runs on AWS with Terraform stacks in [`staging/`](staging) and
[`production/`](production), shared modules in [`modules/`](modules), and the
Autojudge AMI template in [`packer/`](packer). Local Docker Compose stacks live
in [`development/`](development) and [`regression/`](regression).

Deployments run from GitHub Actions:

- [`deploy-staging.yaml`](../.github/workflows/deploy-staging.yaml) deploys
  staging on every push to `main`, publishing images as `latest`.
- [`deploy-production.yaml`](../.github/workflows/deploy-production.yaml)
  deploys production when a release is published, publishing images with the
  release tag.

Both call [`deploy.yaml`](../.github/workflows/deploy.yaml), which provisions
the ECR repositories and network, publishes the application and telemetry
images, builds the Autojudge AMI, runs the database migrations, applies the stack, and uploads the webapp.

## AWS free tier

The stacks only use services and instance types available on the AWS free
account plan:

- EC2 hosts for every container (ECS with the EC2 launch type, no Fargate):
  `t3.small` for Core (standard CPU credits), `m7i-flex.large` for the
  telemetry services and for each Autojudge host, with 30 GiB gp3 root disks.
- No NAT gateway: the hosts run in the public subnets with a public IPv4
  address and security groups that only admit the load balancer (Core and
  telemetry) or nothing (Autojudge). RDS and ElastiCache stay in the private
  subnets.
- One ALB per environment, shared by Core and the telemetry distribution.
- RDS `db.t4g.micro` in one availability zone with 20 GiB of gp2 storage and
  1 day of backups; ElastiCache with a single `cache.t4g.micro` node.
- SSM Parameter Store SecureStrings instead of Secrets Manager, a fixed
  private IP instead of Cloud Map, and alarm-driven step scaling instead of
  Container Insights.
- ECR keeps the two newest images per repository.

Free-tier allowances are per account, so staging and production in the same
account share them, and on the free account plan every hour is paid from the
plan's credits. Usage that still costs money or credits includes the instance,
ALB and public IPv4 hours above the allowances, EBS volumes and the AMI
snapshots beyond the free storage, ECR storage above 500 MB, and the CloudWatch
`GetMetricData` requests made by Alloy.

## First run

Complete these steps once per environment (`staging` and `production`) before
running the deploy workflows. The examples use staging and `us-east-1`; repeat
them with `production`. Using a separate AWS account per environment is
recommended.

Requirements: the AWS CLI authenticated as an administrator of the target
account, and the GitHub CLI (`gh`) authenticated with admin access to
`leonfoliveira/forseti`.

```bash
ENVIRONMENT=staging
AWS_REGION=us-east-1
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
```

### 1. Create the Terraform state bucket

Terraform state contains the generated root password, so the bucket must be
private. Bucket names are global; the account ID keeps the name unique.

```bash
STATE_BUCKET="$ENVIRONMENT-forseti-terraform-state-$ACCOUNT_ID"

# Outside us-east-1, add: --create-bucket-configuration LocationConstraint=$AWS_REGION
aws s3api create-bucket --bucket "$STATE_BUCKET" --region "$AWS_REGION"
aws s3api put-public-access-block --bucket "$STATE_BUCKET" \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-versioning --bucket "$STATE_BUCKET" \
  --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket "$STATE_BUCKET" \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
```

Each stack stores its state at `<env>/terraform.tfstate` and locks it with an
S3 lock file. If an environment was applied before with local state, migrate it
once with `terraform init -migrate-state` and the backend configuration from
[Running Terraform locally](#running-terraform-locally).

### 2. Allow GitHub Actions to assume an AWS role

Create the GitHub OIDC identity provider once per AWS account (skip it if
`aws iam list-open-id-connect-providers` already lists
`token.actions.githubusercontent.com`):

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com
```

Create a role that only the matching GitHub environment of this repository can
assume:

```bash
cat > trust-policy.json <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::$ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:leonfoliveira/forseti:environment:$ENVIRONMENT"
      }
    }
  }]
}
EOF

aws iam create-role \
  --role-name "$ENVIRONMENT-forseti-github-deploy-role" \
  --assume-role-policy-document file://trust-policy.json \
  --max-session-duration 14400
rm trust-policy.json
```

The four-hour maximum session lets the deploy jobs keep their credentials
through the initial database creation and the AMI build.

The deployment manages VPC, EC2 (including the temporary Packer instance and
AMIs and subnet CIDR reservations), Auto Scaling, ECS, ECR, ELB, RDS,
ElastiCache, SQS, S3, CloudFront, EventBridge Scheduler, Application Auto
Scaling, CloudWatch (log groups and alarms), SSM parameters, and IAM roles, policies, instance profiles and service-linked
roles. It also needs read and write access to the state bucket. Attach a policy
that covers these services; in a dedicated account, `AdministratorAccess` is
the simplest option:

```bash
aws iam attach-role-policy \
  --role-name "$ENVIRONMENT-forseti-github-deploy-role" \
  --policy-arn arn:aws:iam::aws:policy/AdministratorAccess
```

### 3. Configure the GitHub environment

Create the environment and its variables. The deploy workflow stops before
touching AWS if a required variable is missing.

```bash
gh api -X PUT "repos/leonfoliveira/forseti/environments/$ENVIRONMENT"

gh variable set AWS_ROLE_ARN --env "$ENVIRONMENT" \
  --body "arn:aws:iam::$ACCOUNT_ID:role/$ENVIRONMENT-forseti-github-deploy-role"
gh variable set TF_STATE_BUCKET --env "$ENVIRONMENT" --body "$STATE_BUCKET"
gh variable set AWS_REGION --env "$ENVIRONMENT" --body "$AWS_REGION"

# Autojudge sizing: adjust to the expected contest load.
gh variable set AUTOJUDGE_WORKERS --env "$ENVIRONMENT" --body 2
gh variable set AUTOJUDGE_MIN_COUNT --env "$ENVIRONMENT" --body 1
gh variable set AUTOJUDGE_MAX_COUNT --env "$ENVIRONMENT" --body 3
gh variable set AUTOJUDGE_DESIRED_MESSAGES_BY_REPLICA --env "$ENVIRONMENT" --body 5
```

| Variable | Required | Description |
| --- | --- | --- |
| `AWS_ROLE_ARN` | Yes | Role assumed by the deploy jobs. |
| `TF_STATE_BUCKET` | Yes | Terraform state bucket. |
| `AUTOJUDGE_WORKERS` | Yes | Worker processes per Autojudge task. |
| `AUTOJUDGE_MIN_COUNT` | Yes | Minimum Autojudge tasks and hosts (at least `1`). |
| `AUTOJUDGE_MAX_COUNT` | Yes | Maximum Autojudge tasks and hosts. |
| `AUTOJUDGE_DESIRED_MESSAGES_BY_REPLICA` | Yes | Target submission-queue messages per Autojudge task. |
| `AWS_REGION` | No | Deployment and state bucket region; defaults to `us-east-1`. |
| `CORE_DESIRED_COUNT` | No | Core task count; defaults to `1` in staging and `2` in production. |
| `CORE_ALLOWED_ORIGINS` | No | JSON list of extra browser origins, for example `["https://contest.example.com"]`. |

Every deploy job uses this environment, so protection rules such as required
reviewers apply to each job. For production, consider limiting the environment
to release tags under **Settings > Environments > production > Deployment
branches and tags**.

### 4. Run the first deployment

The first run creates the database and builds the AMI, so it takes
considerably longer than later runs.

- Staging: run the workflow manually, or push to `main`.

  ```bash
  gh workflow run deploy-staging.yaml --ref main
  ```

- Production: publish a release. The workflow first requires a successful
  [regression test](../.github/workflows/regression-test-branch.yaml) run for
  the tagged commit or a recent one on `main`.

  ```bash
  gh workflow run regression-test-branch.yaml --ref main  # if none has passed yet
  gh release create v1.0.0 --target main --generate-notes
  ```

Migrations run automatically before Core starts, so the database does not need
manual preparation.

### 5. Verify and sign in

Initialize the stack with the remote state as described in
[Running Terraform locally](#running-terraform-locally), then read the webapp
URL and the root password:

```bash
terraform output -raw webapp_cloudfront_domain_name
aws ssm get-parameter --with-decryption \
  --name "$ENVIRONMENT-forseti-core-root-password" \
  --query Parameter.Value --output text
```

Open `https://` plus the webapp domain and sign in as root.

Grafana is at the `grafana_url` output. Sign in as `admin` with the password
from Parameter Store:

```bash
terraform output -raw grafana_url
aws ssm get-parameter --with-decryption \
  --name "$ENVIRONMENT-forseti-grafana-admin-password" \
  --query Parameter.Value --output text
```

To diagnose a failed
migration, read the workflow log or the CloudWatch log group in the
`core_migration_log_group_name` output. Core and Autojudge tasks log to the
groups in the `core_log_group_name` and `autojudge_log_group_name` outputs,
and the telemetry services to `telemetry_log_group_name`.

## Running Terraform locally

Validation does not need AWS credentials or the backend:

```bash
cd infrastructure/staging
terraform fmt -recursive -check ..
terraform init -backend=false
terraform validate
```

To inspect or change a deployed environment, initialize the remote state.
Confirm the target account before running `plan` or `apply`; the workflow
supplies the image, AMI and Autojudge variables, so pass the deployed values
when applying by hand.

```bash
cd infrastructure/staging
terraform init \
  -backend-config="bucket=staging-forseti-terraform-state-<account id>" \
  -backend-config="region=us-east-1"
```

See [`documentation/docs/developers.md`](../documentation/docs/developers.md)
for how Core and Autojudge are deployed.
