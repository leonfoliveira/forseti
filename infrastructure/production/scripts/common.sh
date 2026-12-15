#!/usr/bin/env bash
#
# Shared definitions of the production CloudFormation stacks, sourced by the
# other scripts and by the scripts of deployment/production/.
#
# There are two sets of stacks:
#
# - The infrastructure stacks (infrastructure/production/stacks/<stack>.yaml),
#   which do not depend on a release. 00-data holds what a teardown keeps.
# - The deployment stacks (deployment/production/stacks/<NN-name>.yaml, given as
#   deployment-<NN-name>), which run a release on that infrastructure.
#
# The Deploy Production workflow deploys both, in that order.
#
# Every template is deployed as the stack forseti-production-<stack>. An
# infrastructure stack consumes the outputs of the stacks deployed before it
# through parameters with the same names. A deployment stack never reads them:
# it reads the infrastructure from the forseti-production-infrastructure-* SSM
# parameters the infrastructure stacks publish, which are the defaults of its
# parameters. Values that neither provides (the hosted zone, the release
# version, the AMI) come from CFN_<parameter name> environment variables.

repository_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
export AWS_REGION="${AWS_REGION:-us-east-2}"
export AWS_PAGER=""

# In deploy order. The infrastructure stacks never take a parameter from the
# outputs of a deployment stack.
infrastructure_stacks=(00-data 01-params 02-domain 03-firewall 04-network 05-security 06-repositories 07-storage 08-messaging 09-telemetry 10-core 11-autojudge 12-webapp 13-functions 14-alarms 15-audit)
deployment_stacks=(deployment-01-core deployment-02-autojudge deployment-03-functions)
# shellcheck disable=SC2034 # used by the scripts that source this file
stacks=("${infrastructure_stacks[@]}" "${deployment_stacks[@]}")
stack_prefix="forseti-production-"
# The stack that Destroy Production keeps unless it is asked to delete the data.
# shellcheck disable=SC2034 # used by the scripts that source this file
data_stack=00-data
# The Aurora cluster of 07-storage. Its snapshots outlive the stack, so the
# scripts find them by this name.
database_cluster_identifier="${stack_prefix}core-db-cluster"
# The SSM parameter naming the snapshot the next deploy restores the database
# from (written by destroy-all.sh, read by resolve-inputs.sh). It is not part
# of any stack: it must outlive 07-storage.
# shellcheck disable=SC2034 # used by the scripts that source this file
database_snapshot_parameter="${stack_prefix}data-core-db-snapshot-identifier"
# The tags deploy-stack.sh puts on every stack.
# shellcheck disable=SC2034 # used by the scripts that source this file
stack_tags=(Project=forseti Environment=production)

# Where deploy-stack.sh saves the state of each stack before changing it, for
# rollback.sh. Only set in GitHub Actions, where RUNNER_TEMP is emptied for
# every job: one run never restores the state saved by another.
rollback_dir="${RUNNER_TEMP:+$RUNNER_TEMP/forseti-rollback}"

stack_name() {
  echo "${stack_prefix}$1"
}

# Prints the path of the template of a stack.
stack_template() {
  case "$1" in
  deployment-*) echo "$repository_dir/deployment/production/stacks/${1#deployment-}.yaml" ;;
  *) echo "$repository_dir/infrastructure/production/stacks/$1.yaml" ;;
  esac
}

# CloudFront only accepts ACM certificates and web ACLs from us-east-1.
stack_region() {
  case "$1" in
  02-domain | 03-firewall) echo us-east-1 ;;
  *) echo "$AWS_REGION" ;;
  esac
}

# Prints the status of a stack, or NONE if it does not exist.
stack_status() {
  aws cloudformation describe-stacks \
    --region "$(stack_region "$1")" \
    --stack-name "$(stack_name "$1")" \
    --query 'Stacks[0].StackStatus' \
    --output text 2>/dev/null || echo NONE
}

# Saves the deployed template and parameter values of a stack to
# $rollback_dir/<stack>/ and appends the stack to $rollback_dir/deployed, so
# rollback.sh can restore it. A stack that does not exist yet (or whose
# creation failed) has nothing to restore: it is appended to
# $rollback_dir/created instead. Only the first call for a stack counts.
save_stack_state() {
  local stack="$1" status="$2" dir name region
  [ -n "$rollback_dir" ] || return 0
  dir="$rollback_dir/$stack"
  [ ! -e "$dir" ] || return 0
  mkdir -p "$dir"

  if [ "$status" = NONE ] || [ "$status" = ROLLBACK_COMPLETE ]; then
    echo "$stack" >>"$rollback_dir/created"
    return
  fi

  name="$(stack_name "$stack")"
  region="$(stack_region "$stack")"
  echo "Saving the deployed state of $name for rollback"
  # TemplateBody is a string for YAML templates and an object for JSON ones.
  aws cloudformation get-template --region "$region" --stack-name "$name" \
    --template-stage Original --output json |
    jq -r '.TemplateBody | if type == "string" then . else tojson end' >"$dir/template"
  aws cloudformation describe-stacks --region "$region" --stack-name "$name" --output json |
    jq '.Stacks[0].Parameters // [] | map({ParameterKey, ParameterValue})' >"$dir/parameters.json"
  echo "$stack" >>"$rollback_dir/deployed"
}

# Prints a JSON object with the outputs of every deployed production stack.
live_outputs() {
  local region
  for region in $(printf '%s\n' "$AWS_REGION" us-east-1 | sort -u); do
    aws cloudformation describe-stacks --region "$region" --output json |
      jq --arg prefix "$stack_prefix" '[.Stacks[] | select(.StackName | startswith($prefix)) | .Outputs // [] | .[]]'
  done | jq -s 'add | map({key: .OutputKey, value: .OutputValue}) | from_entries'
}

# Prints the values that fill the parameters of a stack, as a JSON object: the
# outputs of every deployed production stack for an infrastructure stack (none
# for a deployment stack, which reads the infrastructure from SSM parameters),
# over the template default of every SSM-typed parameter. The SSM parameter name
# is always passed, so a stack never keeps the value of a parameter that had
# another type before (aws cloudformation deploy would reuse it).
stack_inputs() {
  local outputs='{}'
  case "$1" in
  deployment-*) ;;
  *) outputs="$(live_outputs)" ;;
  esac
  aws cloudformation get-template-summary \
    --region "$(stack_region "$1")" \
    --template-body "file://$(stack_template "$1")" \
    --output json |
    jq --argjson outputs "$outputs" '[.Parameters[]
      | select((.ParameterType | startswith("AWS::SSM::Parameter::Value<")) and .DefaultValue != null)
      | {key: .ParameterKey, value: .DefaultValue}] | from_entries + $outputs'
}

# Prints the outputs of one stack as a JSON object.
stack_outputs() {
  aws cloudformation describe-stacks \
    --region "$(stack_region "$1")" \
    --stack-name "$(stack_name "$1")" \
    --output json |
    jq '.Stacks[0].Outputs // [] | map({key: .OutputKey, value: .OutputValue}) | from_entries'
}

# Prints the parameter names a template declares, one per line.
template_parameters() {
  aws cloudformation get-template-summary \
    --region "$(stack_region "$1")" \
    --template-body "file://$(stack_template "$1")" \
    --query 'Parameters[].ParameterKey' \
    --output text | tr '\t' '\n'
}

# Resolves a parameter: CFN_<name> from the environment wins over the outputs
# of the deployed stacks (given as a JSON object). Prints nothing if neither
# has it.
resolve_parameter() {
  local name="$1" outputs="$2" env_name="CFN_$1"
  if [ -n "${!env_name:-}" ]; then
    echo "${!env_name}"
  else
    jq -r --arg name "$name" '.[$name] // empty' <<<"$outputs"
  fi
}

# Writes the outputs of every deployed production stack to $GITHUB_ENV as
# CFN_<output name>, for the following GitHub Actions steps. Output values are
# not secret (secrets are referenced by ARN), but each is written with a random
# heredoc delimiter so any value stays intact.
export_outputs() {
  local delimiter
  delimiter="CFN_OUTPUT_$(openssl rand -hex 16)"
  jq -r --arg d "$delimiter" 'to_entries[] | "CFN_\(.key)<<\($d)\n\(.value)\n\($d)"' <<<"$1" >>"$GITHUB_ENV"
}

# Updates a stack with its deployed template and parameters, except the given
# ones (<key>=<value>...), and waits for the update to finish. The deploys
# keep these values later (aws cloudformation deploy reuses the value of every
# parameter it is not given).
set_stack_parameters() {
  local stack="$1" name region overrides parameters output
  shift
  name="$(stack_name "$stack")"
  region="$(stack_region "$stack")"
  overrides="$(printf '%s\n' "$@" | jq -R 'split("=") | {key: .[0], value: (.[1:] | join("="))}' | jq -s from_entries)"
  parameters="$(aws cloudformation describe-stacks --region "$region" --stack-name "$name" \
    --query 'Stacks[0].Parameters[].ParameterKey' --output json |
    jq -c --argjson overrides "$overrides" 'map(
      if $overrides[.] != null then {ParameterKey: ., ParameterValue: $overrides[.]}
      else {ParameterKey: ., UsePreviousValue: true} end)')"

  echo "Setting $* in $name"
  if ! output="$(aws cloudformation update-stack --region "$region" --stack-name "$name" \
    --use-previous-template --capabilities CAPABILITY_NAMED_IAM \
    --parameters "$parameters" 2>&1)"; then
    if grep -q 'No updates are to be performed' <<<"$output"; then
      echo "$name already has $*"
      return
    fi
    echo "$output" >&2
    return 1
  fi
  aws cloudformation wait stack-update-complete --region "$region" --stack-name "$name"
}

# Stops the CloudTrail trail of an audit stack and empties its bucket, which
# CloudFormation cannot delete otherwise. Takes the stack outputs as JSON.
empty_audit_trail() {
  local trail bucket
  trail="$(jq -r '.TrailName // empty' <<<"$1")"
  [ -z "$trail" ] || aws cloudtrail stop-logging --name "$trail"
  bucket="$(jq -r '.TrailBucketName // empty' <<<"$1")"
  if [ -n "$bucket" ]; then
    echo "Emptying s3://$bucket"
    aws s3 rm "s3://$bucket" --recursive --only-show-errors
  fi
}

# Prints the status of an Aurora cluster (available, stopping, stopped...).
database_status() {
  aws rds describe-db-clusters --db-cluster-identifier "$1" \
    --query 'DBClusters[0].Status' --output text
}

# Waits until an Aurora cluster has a given status, polling every 30 seconds.
# Gives up after 30 minutes.
wait_database_status() {
  local attempt status
  for ((attempt = 1; attempt <= 60; attempt++)); do
    status="$(database_status "$1")"
    [ "$status" != "$2" ] || return 0
    echo "Waiting for $1 to be $2 (now $status)"
    sleep 30
  done
  echo "$1 is still $status after 30 minutes" >&2
  return 1
}

# Prints the newest available manual snapshot of the Aurora cluster (the final
# snapshot CloudFormation takes when 07-storage is deleted), or nothing.
latest_database_snapshot() {
  aws rds describe-db-cluster-snapshots --db-cluster-identifier "$database_cluster_identifier" \
    --snapshot-type manual --output json |
    jq -r '[.DBClusterSnapshots[] | select(.Status == "available")]
      | sort_by(.SnapshotCreateTime) | last | .DBClusterSnapshotIdentifier // empty'
}

# Prints the ARNs of the Secrets Manager secrets of a stack, one per line.
stack_secrets() {
  aws cloudformation describe-stack-resources \
    --region "$(stack_region "$1")" \
    --stack-name "$(stack_name "$1")" \
    --query "StackResources[?ResourceType=='AWS::SecretsManager::Secret'].PhysicalResourceId" \
    --output text | tr '\t' '\n' | grep -v '^None$' || true
}

# Deletes secrets that are still scheduled for deletion, so that the next
# deploy can create secrets with the same names. Secrets that do not exist are
# skipped.
force_delete_secrets() {
  local secret
  for secret in "$@"; do
    aws secretsmanager delete-secret --secret-id "$secret" \
      --force-delete-without-recovery >/dev/null 2>&1 || true
  done
}
