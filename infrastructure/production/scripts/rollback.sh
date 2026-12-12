#!/usr/bin/env bash
#
# Restores the production stacks deployed in the current GitHub Actions run to
# the state deploy-stack.sh saved before changing them, in the reverse order of
# the deploy. Run by the deploy workflow when it fails or is cancelled.
#
# CloudFormation already rolls back the stack whose update failed; the stacks
# deployed before it are updated back to their previous template and
# parameters. Stacks the run created are left in place: the next run updates
# them. Nothing outside CloudFormation is reverted (database migrations, images,
# AMIs, instance refreshes, the webapp files).
#
# A stack that cannot be restored does not stop the others; the script lists
# them and fails at the end.
#
# Usage: rollback.sh
set -uo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

if [ -z "$rollback_dir" ]; then
  echo "::error::rollback.sh only runs in GitHub Actions, where RUNNER_TEMP is set" >&2
  exit 1
fi

# Waits until a stack is no longer being changed (a cancelled run leaves its
# last update running in CloudFormation), for up to an hour, and prints its
# final status.
wait_until_stable() {
  local stack="$1" status attempt
  for ((attempt = 0; attempt < 180; attempt++)); do
    status="$(stack_status "$stack")"
    case "$status" in
    *_IN_PROGRESS) sleep 20 ;;
    *)
      echo "$status"
      return 0
      ;;
    esac
  done
  echo "$status"
  return 1
}

restore_stack() {
  local stack="$1" dir="$rollback_dir/$1" name region status output tags=() tag
  name="$(stack_name "$stack")"
  region="$(stack_region "$stack")"

  if ! status="$(wait_until_stable "$stack")"; then
    echo "::error::$name is still $status after an hour" >&2
    return 1
  fi

  if [ "$status" = UPDATE_ROLLBACK_FAILED ]; then
    echo "$name failed to roll back; continuing its rollback"
    aws cloudformation continue-update-rollback --region "$region" --stack-name "$name" || return 1
    aws cloudformation wait stack-rollback-complete --region "$region" --stack-name "$name" || return 1
  fi

  for tag in "${stack_tags[@]}"; do
    tags+=("Key=${tag%%=*},Value=${tag#*=}")
  done

  echo "Restoring $name"
  if ! output="$(aws cloudformation update-stack --region "$region" --stack-name "$name" \
    --template-body "file://$dir/template" \
    --parameters "file://$dir/parameters.json" \
    --capabilities CAPABILITY_NAMED_IAM \
    --tags "${tags[@]}" 2>&1)"; then
    if grep -q 'No updates are to be performed' <<<"$output"; then
      echo "$name is already in its previous state"
      return 0
    fi
    echo "$output" >&2
    return 1
  fi
  aws cloudformation wait stack-update-complete --region "$region" --stack-name "$name"
}

if [ -s "$rollback_dir/created" ]; then
  echo "Leaving the stacks created in this run in place: $(paste -sd ' ' "$rollback_dir/created")"
fi

if [ ! -s "$rollback_dir/deployed" ]; then
  echo "No existing stack was deployed in this run; nothing to roll back"
  exit 0
fi

mapfile -t deployed <"$rollback_dir/deployed"
failed=()
for ((i = ${#deployed[@]} - 1; i >= 0; i--)); do
  stack="${deployed[i]}"
  if ! restore_stack "$stack"; then
    echo "::error::Could not restore $(stack_name "$stack")"
    failed+=("$stack")
  fi
done

if [ "${#failed[@]}" -gt 0 ]; then
  echo "::error::Stacks not restored, to correct by hand: ${failed[*]}"
  exit 1
fi
echo "Restored: $(printf '%s\n' "${deployed[@]}" | tac | paste -sd ' ')"
