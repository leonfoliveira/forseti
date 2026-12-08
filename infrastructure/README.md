# Forseti infrastructure

Terraform (and Packer) definitions for the AWS production stack using a **Free Tier** account, 
plus the Docker Compose stacks used for development and regression tests. 
See [AGENTS.md](AGENTS.md) for conventions and the layout.

## Before the first production deploy

Production deploys run from `.github/workflows/deploy-production.yaml` when a GitHub
release is published, or manually (**Run workflow** in the Actions tab) to redeploy the
latest release. The workflow creates almost everything (ECR repositories, images,
AMI, database, hosts, webapp), but it assumes the items below already exist. Do them once,
in the AWS account and region (`us-east-2`) that will host production.

### 1. Check the AWS account

- Use a dedicated AWS account, or one with no existing `forseti-production-*` resources.
- The stack creates a VPC, two Elastic IPs, three `t3` EC2 hosts (Core, telemetry,
  Autojudge), a `db.t3.micro` PostgreSQL instance, a `cache.t3.micro` Redis node, and
  CloudFront distributions. Make sure the account has quota for them
  (VPCs, Elastic IPs, running On-Demand Standard vCPUs) and that its plan allows these
  instance types. They are not all free-tier eligible.
- Packer builds the AMI in the region's **default VPC** with a temporary `t3.small`.
  If the default VPC was deleted, recreate it
  (`aws ec2 create-default-vpc --region us-east-2`).

### 2. Create the Terraform state bucket

The S3 backend in [production/providers.tf](production/providers.tf) is not created by
Create the bucket `forseti-terraform-bucket` in `us-east-2` before the first
`terraform init`:

```bash
aws s3api create-bucket --bucket forseti-terraform-bucket --region us-east-2
  --create-bucket-configuration LocationConstraint=us-east-2
aws s3api put-public-access-block --bucket forseti-terraform-bucket \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
aws s3api put-bucket-versioning --bucket forseti-terraform-bucket \
  --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket forseti-terraform-bucket \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
```

S3 bucket names are global; if the name is taken, change `bucket` in `providers.tf` and
the references in the documentation. Locking uses S3 lock files (`use_lockfile`), so no
DynamoDB table is needed. The state contains the generated root and database passwords,
so restrict access to this bucket and never copy the state into the repository.

### 3. Create the hosted zone and delegate the domain

The stack serves the webapp on `*.<domain>`, Core on `api.<domain>`, Grafana on
`grafana.<domain>`, and Faro on `faro.<domain>`, and adds `db.<domain>` and
`cache.<domain>` records. The domain is `TF_VAR_domain_name` in the deploy, plan, and
destroy workflows (`forsetijudge.com`). Terraform looks up its Route 53 public hosted
zone but does not create it: destroying and recreating a zone would give it new name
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

### 4. Give GitHub Actions AWS credentials

The workflows authenticate with the access keys of dedicated IAM users, stored as
GitHub repository secrets (GitHub OpenID Connect federation is not available in the
AWS free tier plan):

1. Create an IAM user for deployments, without console access.
2. Create a policy using [deploy-policy.json](production/deploy-policy.json) and attach
   it to the user.
3. Create an access key for the user (use case **Application running outside AWS**).
4. Add the key as the repository secrets `AWS_ACCESS_KEY_ID` and
   `AWS_SECRET_ACCESS_KEY` (GitHub: **Settings > Secrets and variables > Actions**).

The policy grants broad account-wide access to several services and can create and pass
privileged stack roles, so treat the user as an account administrator. Unlike an OIDC
role, the keys are not bound to release tags: any workflow in the repository that can
read secrets can use them. Limit write access to the repository to maintainers, protect
tag creation so only they can publish a release, and rotate the keys periodically and
whenever they may have leaked.

**Plan Production Infrastructure** runs `terraform plan` against the production state on
every push to `main` (and manually). It uses the deployed release version and autojudge
AMI, so the plan shows only configuration changes that the next release would apply. It
does not take the state lock, so it never blocks a deploy. It needs a separate,
read-only user:

1. Create another IAM user, without console access.
2. Create a policy using [plan-policy.json](production/plan-policy.json) and attach it
   to the user. It grants read access to the state and stack resources, plus decryption
   of production `SecureString` parameters through SSM in `us-east-2`. Update the
   policy if the state bucket name or production region changes.
3. Create an access key for the user and add it as the repository secrets
   `AWS_PLAN_ACCESS_KEY_ID` and `AWS_PLAN_SECRET_ACCESS_KEY`.

The plan user can read sensitive values from the state and production parameters;
restrict access to its keys and to workflow logs accordingly. Some infrastructure read
permissions apply account-wide.

### 5. Validate the configuration

Run the same checks as CI from `infrastructure/production` (no AWS credentials needed):

```bash
terraform fmt -check -recursive
terraform init -backend=false -input=false
terraform validate
```

Optionally, with credentials for the account, preview the stack. The variable values
below are placeholders; the deploy workflow supplies the real ones:

```bash
terraform init
TF_VAR_app_version=0.0.0 TF_VAR_aws_region=us-east-2 TF_VAR_autojudge_ami_id=ami-pending \
  TF_VAR_domain_name=forsetijudge.com \
  terraform plan
```

Do not `apply` from a workstation; the deploy workflow does it so that the images and the
AMI exist first.

### 6. Prepare the release

- The release tag becomes `app_version` and the tag of every ECR image and sandbox
  image, so use a valid Docker tag such as `v1.0.0`.
- Make sure the `main` branch checks (`check-core`, `check-autojudge`, `check-webapp`,
  `check-infrastructure`) and the regression tests pass for the commit being released.
- Review Flyway migrations in `applications/core/src/main/resources/migration`. They run
  against the production database before the new Core version starts, so on the first
  deploy they create the whole schema.

### 7. Publish the release

Publishing the release starts **Deploy Production**. The first run takes longer than
later ones because it creates the RDS instance and the ElastiCache node. Runs are
serialized (`concurrency: deploy-production`), and a failed run can be re-run from the
Actions tab. To redeploy the latest release without publishing a new one, run
**Deploy Production** manually; it checks out and deploys the latest release's tag.
Watch the Packer, migration, and `terraform apply` steps in particular.

After the deploy succeeds, the workflow builds the MkDocs site in `documentation/` with
the release tag as its version and publishes it to GitHub Pages. Before the first
release, set **Settings > Pages > Source** to **GitHub Actions**. Then, under
**Settings > Environments > github-pages**, allow release tags (for example `v*`) in
**Deployment branches and tags**. By default only `main` can deploy, so a run started by a
release would be rejected.

### If a deployment fails

A failed run does **not** automatically roll back completed steps. Resources and images
created or updated earlier in the run remain, and a failed Terraform apply can leave
successfully applied resource changes in place. Flyway schema changes are not undone
automatically. Before re-running or publishing another release, review the failed step
and the production state; restore or correct any partial changes manually. Re-running a
release is a retry, not a rollback to the previous version.

### Rolling back to the previous release

Run **Rollback Production** from the Actions tab (**Run workflow**), entering the tag of
the latest release as confirmation. It:

1. Checks that the given tag is the latest release and that a previous release exists.
2. Deletes the latest release (the tag is kept), so the previous release becomes the
   latest one.
3. Runs **Deploy Production**, which deploys the new latest release.

If the deploy fails after the release was deleted, re-run only the failed job, or run
**Deploy Production** manually; re-running the whole rollback would delete another
release.

Flyway migrations are forward-only: the rollback does not revert schema changes made by
the deleted release, so the previous version must still work with the current schema.
Revert incompatible database changes manually before rolling back.

## After the first deploy

- Read the generated passwords from SSM Parameter Store (they are `SecureString`
  parameters). The root password signs in to the webapp as `root` and to Grafana as
  `root`:

  ```bash
  aws ssm get-parameter --region us-east-1 --with-decryption \
    --name forseti-production-root-password --query Parameter.Value --output text
  ```

- Updates in root passwords reflect immediately in the webapp, but not in Grafana, 
  which requires a server restart to take effect.
- The site is served on any subdomain of the domain (for example
  `https://www.forsetijudge.com`), Core on `https://api.forsetijudge.com`, and Grafana
  on `https://grafana.forsetijudge.com`, all over HTTPS through CloudFront.
- Sign in as `root` and create the first contest and admin member. Root sessions
  expire after 15 minutes.
- Core and the telemetry host are still reachable directly by their public IPs over
  plain HTTP (ports 80, 3000, and 12347). Restrict their security groups to CloudFront
  (the `com.amazonaws.global.cloudfront.origin-facing` prefix list) before exposing
  sensitive data.
- Container output (Core, the Flyway migration, Autojudge, and telemetry) goes to
  CloudWatch Logs, in the log groups `/ecs/forseti-production-core`,
  `/ecs/forseti-production-autojudge`, and `/ecs/forseti-production-telemetry`, kept
  for 7 days:

  ```bash
  aws logs tail /ecs/forseti-production-core --region us-east-2 --follow
  ```

- The database has no deletion protection and is not Multi-AZ. Review its backup
  retention and enable deletion protection before running a real contest.

## Destroying production

Run **Destroy Production** from the Actions tab (**Run workflow**) and type
`destroy forseti-production` as confirmation. It runs
[destroy-all.sh](production/scripts/destroy-all.sh), which:

1. Loads the outputs of every stack and destroys the stacks in reverse order
   (`08-applications` to `01-params`), skipping stacks whose state is already empty, so
   a failed run can simply be re-run.
2. Deletes the ECR images and empties the application buckets (submissions,
   attachments, telemetry data, and the webapp) before destroying them.
3. Deregisters the autojudge AMIs built by Packer and deletes their snapshots.

The Terraform state bucket and the GitHub releases are kept, so publishing a release
or running **Deploy Production** again recreates the stack, with new generated
passwords and an empty database.

RDS takes a final snapshot, `forseti-production-core-db-final`, before the database is
deleted. Restore it manually if the data is needed. A snapshot left by a previous
destroy blocks the next one: the workflow stops before deleting anything unless
**delete_old_db_snapshot** is checked, which deletes it. Snapshots are billed for
storage, so delete the final snapshot once it is no longer needed.
