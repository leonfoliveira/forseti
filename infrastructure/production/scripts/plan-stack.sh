#!/usr/bin/env bash
#
# Shows what deploying one production CloudFormation stack would change, with a
# change set that is deleted afterwards. Nothing is deployed.
#
# Parameters are resolved as in deploy-stack.sh; those without a value keep the
# value the stack was deployed with (for example the release version and the
# autojudge AMI). Stacks that do not exist yet are only reported.
#
# Usage: plan-stack.sh <stack>, e.g. plan-stack.sh 10-core
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

stack="${1:?usage: plan-stack.sh <stack>}"
name="$(stack_name "$stack")"
region="$(stack_region "$stack")"

status="$(stack_status "$stack")"
case "$status" in
NONE)
  echo "$name: does not exist and will be created"
  exit 0
  ;;
*_IN_PROGRESS | ROLLBACK_COMPLETE)
  echo "$name: is $status; skipping"
  exit 0
  ;;
esac

outputs="$(stack_inputs "$stack")"
deployed="$(aws cloudformation describe-stacks --region "$region" --stack-name "$name" \
  --query 'Stacks[0].Parameters[].ParameterKey' --output text | tr '\t' '\n')"

parameters="[]"
while IFS= read -r parameter; do
  [ -n "$parameter" ] || continue
  value="$(resolve_parameter "$parameter" "$outputs")"
  if [ -n "$value" ]; then
    parameters="$(jq --arg k "$parameter" --arg v "$value" '. + [{ParameterKey: $k, ParameterValue: $v}]' <<<"$parameters")"
  elif grep -qx -- "$parameter" <<<"$deployed"; then
    parameters="$(jq --arg k "$parameter" '. + [{ParameterKey: $k, UsePreviousValue: true}]' <<<"$parameters")"
  fi
done < <(template_parameters "$stack")

change_set="plan-$(date +%s)"
aws cloudformation create-change-set \
  --region "$region" \
  --stack-name "$name" \
  --change-set-name "$change_set" \
  --change-set-type UPDATE \
  --template-body "file://$(stack_template "$stack")" \
  --capabilities CAPABILITY_NAMED_IAM \
  --parameters "$parameters" >/dev/null

# The waiter fails when the change set has no changes, which is not an error.
aws cloudformation wait change-set-create-complete \
  --region "$region" --stack-name "$name" --change-set-name "$change_set" 2>/dev/null || true

description="$(aws cloudformation describe-change-set \
  --region "$region" --stack-name "$name" --change-set-name "$change_set" --output json)"
aws cloudformation delete-change-set \
  --region "$region" --stack-name "$name" --change-set-name "$change_set"

change_status="$(jq -r .Status <<<"$description")"
if [ "$change_status" = FAILED ]; then
  reason="$(jq -r .StatusReason <<<"$description")"
  if grep -q "didn't contain changes\|No updates are to be performed" <<<"$reason"; then
    echo "$name: no changes"
    exit 0
  fi
  echo "::error::$name: the change set failed: $reason"
  exit 1
fi

count="$(jq '.Changes | length' <<<"$description")"
echo "$name: $count change(s)"
jq -r '.Changes[].ResourceChange
  | "  \(.Action)\t\(.LogicalResourceId)\t\(.ResourceType)\(if .Replacement == "True" then "\t(replacement)" elif .Replacement == "Conditional" then "\t(may be replaced)" else "" end)"' \
  <<<"$description"
