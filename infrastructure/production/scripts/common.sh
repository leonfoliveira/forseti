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
stacks=(01-params 02-domain 03-firewall 04-network 05-security 06-repositories 07-storage 08-messaging 09-telemetry 10-applications 11-functions 12-audit)
stack_prefix="forseti-production-"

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

# Production is paused while 10-applications runs no Core task (CoreMinCount 0).
is_paused() {
  [ "$(stack_parameter 10-applications CoreMinCount)" = 0 ]
}

# Updates 10-applications with its deployed template and parameters, except
# CoreMinCount and AutojudgeMinCount, and waits for the update to finish.
set_min_counts() {
  local core="$1" autojudge="$2" name region parameters output
  name="$(stack_name 10-applications)"
  region="$(stack_region 10-applications)"
  parameters="$(aws cloudformation describe-stacks --region "$region" --stack-name "$name" \
    --query 'Stacks[0].Parameters[].ParameterKey' --output json |
    jq -c --arg core "$core" --arg autojudge "$autojudge" 'map(
      if . == "CoreMinCount" then {ParameterKey: ., ParameterValue: $core}
      elif . == "AutojudgeMinCount" then {ParameterKey: ., ParameterValue: $autojudge}
      else {ParameterKey: ., UsePreviousValue: true} end)')"

  echo "Setting CoreMinCount=$core and AutojudgeMinCount=$autojudge in $name"
  if ! output="$(aws cloudformation update-stack --region "$region" --stack-name "$name" \
    --use-previous-template --capabilities CAPABILITY_NAMED_IAM \
    --parameters "$parameters" 2>&1)"; then
    if grep -q 'No updates are to be performed' <<<"$output"; then
      echo "$name already has these counts"
      return
    fi
    echo "$output" >&2
    return 1
  fi
  aws cloudformation wait stack-update-complete --region "$region" --stack-name "$name"
}

# Sets the state (ENABLED or DISABLED) of every schedule of the scheduled
# functions (11-functions), which need the database and the NAT instance.
# update-schedule replaces the whole schedule, so each one is read first.
set_function_schedules() {
  local state="$1" group schedule
  [ "$(stack_status 11-functions)" != NONE ] || return 0
  group="$(stack_outputs 11-functions | jq -r '.FunctionsScheduleGroupName // empty')"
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
