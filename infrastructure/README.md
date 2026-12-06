# Forseti infrastructure

Terraform (and Packer) definitions for the AWS production stack, plus the Docker Compose
stacks used for development and regression tests. See [AGENTS.md](AGENTS.md) for
conventions and the layout.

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
- Packer builds the AMI in the region's **default VPC** with a temporary `t3.medium`.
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

### 3. Let GitHub Actions assume an AWS role

The workflow authenticates with OpenID Connect (no long-lived keys):

1. Create the GitHub OIDC identity provider in IAM
   (`https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`).
2. Create an IAM role whose trust policy allows `sts:AssumeRoleWithWebIdentity` for that
   provider, limited to this repository. A release publishes from its tag, so allow
   `repo:leonfoliveira/forseti:ref:refs/tags/*` (add a `StringLike` condition on
   `token.actions.githubusercontent.com:sub`).
3. Create a policy using `deploy-policy.json` and attach it to the role.
4. Add the role ARN as the repository secret `AWS_ROLE_ARN`
   (GitHub: **Settings > Secrets and variables > Actions**).

The policy grants broad account-wide access to several services and can create and pass
privileged stack roles, so treat the role as an account administrator. Keep its trust
restricted to release tags and protect tag creation so only maintainers can publish a
release. Do not name the deployment role `forseti-production-*`, since the policy can
modify roles with that prefix.

**Plan Production Infrastructure** runs `terraform plan` against the production state on
every push to `main` (and manually). It uses the deployed release version and autojudge
AMI, so the plan shows only configuration changes that the next release would apply. It
does not take the state lock, so it never blocks a deploy. It needs a separate,
read-only role:

1. Create another IAM role trusted by the same OIDC provider, limited to
   `repo:leonfoliveira/forseti:ref:refs/heads/main`.
2. Create a policy using [plan-policy.json](production/plan-policy.json) and attach it
   to the role. It grants read access to the state and stack resources, plus decryption
   of production `SecureString` parameters through SSM in `us-east-2`. Update the
   policy if the state bucket name or production region changes.
3. Add the role ARN as the repository secret `AWS_PLAN_ROLE_ARN`.

The plan role can read sensitive values from the state and production parameters;
restrict its trust and access to workflow logs accordingly. Some infrastructure read
permissions apply account-wide.

### 4. Validate the configuration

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
  terraform plan
```

Do not `apply` from a workstation; the deploy workflow does it so that the images and the
AMI exist first.

### 5. Prepare the release

- The release tag becomes `app_version` and the tag of every ECR image and sandbox
  image, so use a valid Docker tag such as `v1.0.0`.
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
- Get the URLs with `terraform output webapp_domain_name` (the site, served over
  HTTPS by CloudFront, which also proxies `/v1/*` to Core and `/collect` to Faro) and
  `terraform output grafana_endpoint`.
- Sign in as `root` and create the first contest and admin member. Root sessions
  expire after 15 minutes.
- Grafana and the direct Core and Faro endpoints are public over plain HTTP, and the stack
  has no custom domain or TLS certificate. Restrict the security groups or add a domain
  and certificate before exposing sensitive data.
- The database has no deletion protection and is not Multi-AZ. Review its backup
  retention and enable deletion protection before running a real contest.
