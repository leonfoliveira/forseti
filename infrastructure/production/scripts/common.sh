#!/usr/bin/env bash
#
# Shared definitions of the production CloudFormation stacks, sourced by the
# other scripts.
#
# Every template is deployed as the stack forseti-production-<file name>. A stack
# consumes the outputs of the previous ones through parameters with the same
# names; values that no stack outputs (the domain, the release version, the AMI)
# come from CFN_<parameter name> environment variables.

stacks_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../stacks" && pwd)"
export AWS_REGION="${AWS_REGION:-us-east-2}"
export AWS_PAGER=""

# In deploy order.
# shellcheck disable=SC2034 # used by the scripts that source this file
stacks=(01-params 02-domain 03-firewall 04-network 05-security 06-repositories 07-storage 08-messaging 09-telemetry 10-core 11-autojudge 12-webapp 13-functions 14-alarms 15-audit)
stack_prefix="forseti-production-"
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
    --template-body "file://$stacks_dir/$1.yaml" \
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

# Prints the value of a parameter of a deployed stack, or nothing if the stack
# or the parameter does not exist.
stack_parameter() {
  aws cloudformation describe-stacks \
    --region "$(stack_region "$1")" \
    --stack-name "$(stack_name "$1")" \
    --output json 2>/dev/null |
    jq -r --arg name "$2" '.Stacks[0].Parameters // [] | .[] | select(.ParameterKey == $name) | .ParameterValue'
}

# Production is paused while 10-core runs no Core task (CoreMinCount 0).
is_paused() {
  [ "$(stack_parameter 10-core CoreMinCount)" = 0 ]
}

# Updates a stack with its deployed template and parameters, except one
# parameter set to a new value, and waits for the update to finish.
set_stack_parameter() {
  local stack="$1" key="$2" value="$3" name region parameters output
  name="$(stack_name "$stack")"
  region="$(stack_region "$stack")"
  parameters="$(aws cloudformation describe-stacks --region "$region" --stack-name "$name" \
    --query 'Stacks[0].Parameters[].ParameterKey' --output json |
    jq -c --arg key "$key" --arg value "$value" 'map(
      if . == $key then {ParameterKey: ., ParameterValue: $value}
      else {ParameterKey: ., UsePreviousValue: true} end)')"

  echo "Setting $key=$value in $name"
  if ! output="$(aws cloudformation update-stack --region "$region" --stack-name "$name" \
    --use-previous-template --capabilities CAPABILITY_NAMED_IAM \
    --parameters "$parameters" 2>&1)"; then
    if grep -q 'No updates are to be performed' <<<"$output"; then
      echo "$name already has $key=$value"
      return
    fi
    echo "$output" >&2
    return 1
  fi
  aws cloudformation wait stack-update-complete --region "$region" --stack-name "$name"
}

# Sets CoreMinCount in 10-core and AutojudgeMinCount in 11-autojudge.
set_min_counts() {
  set_stack_parameter 10-core CoreMinCount "$1"
  set_stack_parameter 11-autojudge AutojudgeMinCount "$2"
}

# Sets the state (ENABLED or DISABLED) of every schedule of the scheduled
# functions (13-functions), which need the database and the NAT instance.
# update-schedule replaces the whole schedule, so each one is read first.
set_function_schedules() {
  local state="$1" group schedule
  [ "$(stack_status 13-functions)" != NONE ] || return 0
  group="$(stack_outputs 13-functions | jq -r '.FunctionsScheduleGroupName // empty')"
  [ -n "$group" ] || return 0
  for schedule in $(aws scheduler list-schedules --group-name "$group" \
    --query 'Schedules[].Name' --output text); do
    [ "$schedule" != None ] || continue
    echo "Setting $schedule to $state"
    aws scheduler update-schedule --cli-input-json "$(aws scheduler get-schedule \
      --group-name "$group" --name "$schedule" --output json |
      jq -c --arg state "$state" '{Name, GroupName, ScheduleExpression,
        ScheduleExpressionTimezone, Description, StartDate, EndDate, KmsKeyArn,
        ActionAfterCompletion, FlexibleTimeWindow, Target, State: $state}
        | with_entries(select(.value != null))')" >/dev/null
  done
}

# Enables or disables (enable or disable) the actions of every alarm of
# 14-alarms, which would otherwise notify while production is paused.
set_alarm_actions() {
  local action="$1" alarms
  [ "$(stack_status 14-alarms)" != NONE ] || return 0
  alarms="$(aws cloudformation describe-stack-resources \
    --region "$(stack_region 14-alarms)" \
    --stack-name "$(stack_name 14-alarms)" \
    --query "StackResources[?ResourceType=='AWS::CloudWatch::Alarm'].PhysicalResourceId" \
    --output text)"
  [ -n "$alarms" ] && [ "$alarms" != None ] || return 0
  echo "Setting the actions of the alarms of 14-alarms to $action"
  # shellcheck disable=SC2086 # one argument per alarm name
  aws cloudwatch "$action-alarm-actions" --alarm-names $alarms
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

# Prints the ID of the NAT instance of 04-network.
nat_instance_id() {
  aws cloudformation describe-stack-resource \
    --region "$(stack_region 04-network)" \
    --stack-name "$(stack_name 04-network)" \
    --logical-resource-id NatInstance \
    --query 'StackResourceDetail.PhysicalResourceId' --output text
}

# Prints the state of an EC2 instance (pending, running, stopping, stopped...).
instance_state() {
  aws ec2 describe-instances --instance-ids "$1" \
    --query 'Reservations[0].Instances[0].State.Name' --output text
}

# Prints the status of an RDS instance (available, stopping, stopped...).
database_status() {
  aws rds describe-db-instances --db-instance-identifier "$1" \
    --query 'DBInstances[0].DBInstanceStatus' --output text
}
