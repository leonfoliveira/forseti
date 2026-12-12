#!/usr/bin/env bash
#
# Creates or updates one production CloudFormation stack and exports its outputs
# for the following GitHub Actions steps, as CFN_<output name>.
#
# Each parameter the template declares is taken from CFN_<name> in the
# environment, or else from the outputs of the deployed stacks. Parameters with
# neither keep their template default.
#
# A stack whose creation failed (ROLLBACK_COMPLETE) cannot be updated, so it is
# deleted and created again.
#
# In GitHub Actions, the deployed state of the stack is saved first, so that
# rollback.sh can restore it if the run fails.
#
# Usage: deploy-stack.sh <stack>, e.g. deploy-stack.sh 04-network
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

stack="${1:?usage: deploy-stack.sh <stack>}"
name="$(stack_name "$stack")"
region="$(stack_region "$stack")"

outputs="$(live_outputs)"
overrides=()
while IFS= read -r parameter; do
  [ -n "$parameter" ] || continue
  value="$(resolve_parameter "$parameter" "$outputs")"
  [ -n "$value" ] && overrides+=("$parameter=$value")
done < <(template_parameters "$stack")

status="$(stack_status "$stack")"
save_stack_state "$stack" "$status"

if [ "$status" = ROLLBACK_COMPLETE ]; then
  echo "$name failed to be created before; deleting it"
  aws cloudformation delete-stack --region "$region" --stack-name "$name"
  aws cloudformation wait stack-delete-complete --region "$region" --stack-name "$name"
fi

echo "Deploying $name in $region"
aws cloudformation deploy \
  --region "$region" \
  --stack-name "$name" \
  --template-file "$stacks_dir/$stack.yaml" \
  --capabilities CAPABILITY_NAMED_IAM \
  --no-fail-on-empty-changeset \
  --tags "${stack_tags[@]}" \
  ${overrides[@]+--parameter-overrides "${overrides[@]}"}

# Output values are not secret (secrets are referenced by ARN), but each is
# written with a random heredoc delimiter so any value stays intact.
if [ -n "${GITHUB_ENV:-}" ]; then
  delimiter="CFN_OUTPUT_$(openssl rand -hex 16)"
  stack_outputs "$stack" |
    jq -r --arg d "$delimiter" 'to_entries[] | "CFN_\(.key)<<\($d)\n\(.value)\n\($d)"' >>"$GITHUB_ENV"
fi
