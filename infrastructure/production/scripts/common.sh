#!/usr/bin/env bash
#
# Shared definitions of the production stacks, sourced by the other scripts.
#
# Production is the AWS CDK app in infrastructure/production-cdk, deployed as
# two CloudFormation stacks: forseti-production in AWS_REGION, with every
# resource, and forseti-production-edge in us-east-1, with the certificate and
# web ACL CloudFront reads from that region.

scripts_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck disable=SC2034 # used by the scripts that source this file
cdk_dir="$(cd "$scripts_dir/../../production-cdk" && pwd)"
export AWS_REGION="${AWS_REGION:-us-east-2}"
export AWS_PAGER=""

main_stack="forseti-production"
# shellcheck disable=SC2034 # used by the scripts that source this file
edge_stack="forseti-production-edge"
# shellcheck disable=SC2034 # used by the scripts that source this file
edge_region="us-east-1"
# The domain the stacks serve (domainName in cdk.json), whose public hosted
# zone already exists.
domain_name="$(jq -r .context.domainName "$cdk_dir/cdk.json")"

# The CDK bootstrap qualifier (@aws-cdk/core:bootstrapQualifier in cdk.json).
cdk_qualifier="forseti"

# Prints the status of a stack (in AWS_REGION unless a region is given), or
# NONE if it does not exist.
stack_status() {
  aws cloudformation describe-stacks \
    --region "${2:-$AWS_REGION}" \
    --stack-name "$1" \
    --query 'Stacks[0].StackStatus' \
    --output text 2>/dev/null || echo NONE
}

# Prints the outputs of a stack as a JSON object, or {} if it does not exist.
stack_outputs() {
  aws cloudformation describe-stacks \
    --region "${2:-$AWS_REGION}" \
    --stack-name "$1" \
    --output json 2>/dev/null |
    jq '.Stacks[0].Outputs // [] | map({key: .OutputKey, value: .OutputValue}) | from_entries' ||
    echo '{}'
}

# Prints one output of the main stack, or nothing.
main_output() {
  stack_outputs "$main_stack" | jq -r --arg name "$1" '.[$name] // empty'
}

# Prints the value of a parameter of the main stack, or nothing if the stack or
# the parameter does not exist.
main_parameter() {
  aws cloudformation describe-stacks \
    --stack-name "$main_stack" \
    --output json 2>/dev/null |
    jq -r --arg name "$1" '.Stacks[0].Parameters // [] | .[] | select(.ParameterKey == $name) | .ParameterValue'
}

# Production is paused while it runs no Core task (CoreMinCount 0).
is_paused() {
  [ "$(main_parameter CoreMinCount)" = 0 ]
}

# Prints the ID of the domain's public Route 53 hosted zone.
hosted_zone_id() {
  local zone
  zone="$(aws route53 list-hosted-zones-by-name --dns-name "$domain_name" \
    --query "HostedZones[?Name=='${domain_name}.' && !Config.PrivateZone].Id | [0]" \
    --output text)"
  if [ -z "$zone" ] || [ "$zone" = None ]; then
    echo "No public hosted zone found for $domain_name" >&2
    return 1
  fi
  echo "${zone#/hostedzone/}"
}

# Prints the ID of the CloudFront origin-facing managed prefix list.
cloudfront_prefix_list_id() {
  local id
  id="$(aws ec2 describe-managed-prefix-lists \
    --filters Name=prefix-list-name,Values=com.amazonaws.global.cloudfront.origin-facing \
    --query 'PrefixLists[0].PrefixListId' --output text)"
  if [ -z "$id" ] || [ "$id" = None ]; then
    echo "No CloudFront origin-facing prefix list found in $AWS_REGION" >&2
    return 1
  fi
  echo "$id"
}

# Fills the array cdk_context with the -c arguments of the values the CDK app
# requires and no file holds: the release (APP_VERSION), the autojudge AMI
# (AUTOJUDGE_AMI_ID), the hosted zone, the prefix list, and the optional
# ALERT_EMAIL. Other settings are in infrastructure/production-cdk/cdk.json.
cdk_context=()
resolve_cdk_context() {
  local zone prefix_list
  : "${APP_VERSION:?APP_VERSION is required}" "${AUTOJUDGE_AMI_ID:?AUTOJUDGE_AMI_ID is required}"
  zone="$(hosted_zone_id)"
  prefix_list="$(cloudfront_prefix_list_id)"
  cdk_context=(
    -c "hostedZoneId=$zone"
    -c "cloudFrontPrefixListId=$prefix_list"
    -c "appVersion=$APP_VERSION"
    -c "autojudgeAmiId=$AUTOJUDGE_AMI_ID"
    -c "region=$AWS_REGION"
  )
  if [ -n "${ALERT_EMAIL:-}" ]; then
    cdk_context+=(-c "alertEmail=$ALERT_EMAIL")
  fi
}

# Runs the CDK CLI of infrastructure/production-cdk (installed with npm ci).
cdk() {
  (cd "$cdk_dir" && npx cdk "$@")
}

# Prints the name of the CDK bootstrap repository the images are pushed to.
assets_repository() {
  echo "cdk-$cdk_qualifier-container-assets-$(aws sts get-caller-identity --query Account --output text)-$AWS_REGION"
}

# Updates the main stack with its deployed template and parameters, except
# CoreMinCount and AutojudgeMinCount, and waits for the update to finish.
set_min_counts() {
  local core="$1" autojudge="$2" parameters output
  parameters="$(aws cloudformation describe-stacks --stack-name "$main_stack" \
    --query 'Stacks[0].Parameters[].ParameterKey' --output json |
    jq -c --arg core "$core" --arg autojudge "$autojudge" 'map(
      if . == "CoreMinCount" then {ParameterKey: ., ParameterValue: $core}
      elif . == "AutojudgeMinCount" then {ParameterKey: ., ParameterValue: $autojudge}
      else {ParameterKey: ., UsePreviousValue: true} end)')"

  echo "Setting CoreMinCount=$core and AutojudgeMinCount=$autojudge in $main_stack"
  if ! output="$(aws cloudformation update-stack --stack-name "$main_stack" \
    --use-previous-template --capabilities CAPABILITY_IAM CAPABILITY_NAMED_IAM \
    --parameters "$parameters" 2>&1)"; then
    if grep -q 'No updates are to be performed' <<<"$output"; then
      echo "$main_stack already has these counts"
      return
    fi
    echo "$output" >&2
    return 1
  fi
  aws cloudformation wait stack-update-complete --stack-name "$main_stack"
}

# Sets the state (ENABLED or DISABLED) of every schedule of the scheduled
# functions, which need the database and the NAT instance. update-schedule
# replaces the whole schedule, so each one is read first.
set_function_schedules() {
  local state="$1" group schedule
  group="$(main_output FunctionsScheduleGroupName)"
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

# Enables or disables (enable or disable) the actions of the alarms that notify
# the alerts topic, which would otherwise report the stopped services. The
# Autojudge scaling alarms are left alone.
set_alarm_actions() {
  local action="$1" topic alarms
  topic="$(aws sns list-topics --query "Topics[?ends_with(TopicArn, ':$main_stack-alarms-topic')].TopicArn | [0]" \
    --output text)"
  [ -n "$topic" ] && [ "$topic" != None ] || return 0
  alarms="$(aws cloudwatch describe-alarms --alarm-name-prefix "$main_stack-" \
    --query "MetricAlarms[?contains(AlarmActions, '$topic')].AlarmName" --output text)"
  [ -n "$alarms" ] && [ "$alarms" != None ] || return 0
  echo "Setting the actions of the alerting alarms to $action"
  # shellcheck disable=SC2086 # one argument per alarm name
  aws cloudwatch "$action-alarm-actions" --alarm-names $alarms
}

# Prints the ID of the NAT instance.
nat_instance_id() {
  main_output NatInstanceId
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
