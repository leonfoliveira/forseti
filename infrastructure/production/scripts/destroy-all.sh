#!/usr/bin/env bash
#
# Destroys every production stack, in the reverse order of the deploy, plus the
# resources the deploy creates outside Terraform (images and the autojudge AMIs).
# The Terraform state bucket is kept.
#
# A stack consumes the outputs of the previous ones as TF_VAR_<output name>, so
# the outputs of every stack are loaded first. Stacks with an empty state are
# skipped, which makes the script safe to re-run after a partial failure.
#
# Data is deleted: the application buckets are emptied and the ECR images
# removed. RDS takes a final snapshot (forseti-production-core-db-final) as
# configured in the database module; set DELETE_OLD_DB_SNAPSHOT=true to delete
# a final snapshot left by a previous destroy, which would otherwise block it.
#
# Usage: destroy-all.sh
# TF_VAR_* are exported dynamically from the stack outputs.
# shellcheck disable=SC2154
set -euo pipefail

stacks_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../stacks" && pwd)"
scripts_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
stacks=(01-params 02-network 03-security 04-repositories 05-storage 06-messaging 07-telemetry 08-applications)
db_snapshot="forseti-production-core-db-final"

# Values that only come from the deploy (release tag, Packer AMI). Destroying
# does not use them, but the stacks declare them as required variables.
export TF_VAR_app_version="${TF_VAR_app_version:-destroy}"
export TF_VAR_autojudge_ami_id="${TF_VAR_autojudge_ami_id:-ami-00000000000000000}"

declare -A has_state

# -----------------------------------------------------------------
# Load the outputs of every stack as TF_VAR_* for the stacks after it
# -----------------------------------------------------------------
for stack in "${stacks[@]}"; do
  dir="$stacks_dir/$stack"
  terraform -chdir="$dir" init -input=false >/dev/null

  if [ -z "$(terraform -chdir="$dir" state list)" ]; then
    echo "$stack: no resources in state"
    has_state[$stack]=false
    continue
  fi
  has_state[$stack]=true

  outputs="$(terraform -chdir="$dir" output -json)"

  # `terraform output -json` prints sensitive values in plain text.
  if [ -n "${GITHUB_ACTIONS:-}" ]; then
    while IFS= read -r value; do
      [ -n "$value" ] || continue
      echo "::add-mask::${value//'%'/'%25'}"
    done < <(jq -r 'to_entries[] | select(.value.sensitive) | .value.value | tostring' <<<"$outputs")
  fi

  while IFS= read -r -d '' name && IFS= read -r -d '' value; do
    export "TF_VAR_$name=$value"
  done < <(jq -j 'to_entries[] | "\(.key)\u0000\(.value.value | if type == "string" then . else tojson end)\u0000"' <<<"$outputs")
done

# Fail before destroying anything if RDS could not take its final snapshot.
if [ "${has_state[05-storage]}" = true ] &&
  aws rds describe-db-snapshots --db-snapshot-identifier "$db_snapshot" >/dev/null 2>&1; then
  if [ "${DELETE_OLD_DB_SNAPSHOT:-false}" = true ]; then
    echo "Deleting the previous final snapshot $db_snapshot"
    aws rds delete-db-snapshot --db-snapshot-identifier "$db_snapshot" >/dev/null
    aws rds wait db-snapshot-deleted --db-snapshot-identifier "$db_snapshot"
  else
    echo "::error::The RDS snapshot $db_snapshot already exists and would block the database deletion. Delete or keep a copy of it, or re-run with DELETE_OLD_DB_SNAPSHOT=true."
    exit 1
  fi
fi

# ---------------------------
# Destroy in the reverse order
# ---------------------------
for ((i = ${#stacks[@]} - 1; i >= 0; i--)); do
  stack="${stacks[i]}"
  dir="$stacks_dir/$stack"

  if [ "${has_state[$stack]}" != true ]; then
    echo "Skipping $stack"
    continue
  fi

  case "$stack" in
  04-repositories)
    # Repositories are not force-deleted: remove their images first. Deleting
    # an image index can leave its child manifests behind, so repeat.
    # The outputs are repository URLs: <registry>/<repository name>.
    for url in "$TF_VAR_core_image" "$TF_VAR_core_migration_image" "$TF_VAR_autojudge_image" "$TF_VAR_otel_lgtm_image"; do
      repository="${url#*/}"
      for _ in 1 2 3 4 5; do
        images="$(aws ecr list-images --repository-name "$repository" --query imageIds --output json)"
        [ "$(jq length <<<"$images")" -gt 0 ] || break
        echo "Deleting $(jq length <<<"$images") images from $repository"
        aws ecr batch-delete-image --repository-name "$repository" --image-ids "$images" >/dev/null
      done
    done
    ;;
  05-storage)
    # Buckets are not force-destroyed: empty them first.
    for bucket in "$TF_VAR_core_bucket_name" "$TF_VAR_webapp_bucket_id" "$TF_VAR_telemetry_bucket_name"; do
      echo "Emptying s3://$bucket"
      aws s3 rm "s3://$bucket" --recursive --only-show-errors
    done
    ;;
  esac

  echo "Destroying $stack"
  terraform -chdir="$dir" destroy -auto-approve -input=false
done

# -------------------------------------------------
# Autojudge AMIs built by Packer, and their snapshots
# -------------------------------------------------
"$scripts_dir/cleanup-amis.sh" none

echo "All production stacks were destroyed."
