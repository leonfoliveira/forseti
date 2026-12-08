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
stacks=(01-params 02-domain 03-firewall 04-network 05-security 06-repositories 07-storage 08-messaging 09-telemetry 10-applications 11-audit)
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
