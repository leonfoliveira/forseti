#!/usr/bin/env bash
#
# Deletes the production CloudFormation stacks, the deployment stacks first,
# then the infrastructure stacks, in the reverse order of their deploy, plus the
# resources the deploy creates outside CloudFormation (images and the autojudge
# AMIs).
#
# With --keep-data (a teardown, the default of the Destroy Production
# workflow), the data survives for the next deploy:
#
# - 00-data is kept: the core bucket (submissions, attachments, exports) and the
#   root and database passwords.
# - Aurora takes a final snapshot when 07-storage is deleted (DeletionPolicy:
#   Snapshot). The newest one is recorded in the SSM parameter
#   $database_snapshot_parameter, which resolve-inputs.sh reads so the next
#   deploy restores the database from it. The $snapshots_kept newest snapshots
#   are kept; older ones are deleted.
#
# Without it, everything is deleted: the core bucket is emptied, 00-data and the
# snapshot record are deleted, and the next deploy starts with an empty
# database and new passwords. The Aurora snapshots are kept; delete them by hand.
#
# Either way, the logs, the cache, the images, and the AMIs are deleted, and
# the webapp and trail buckets emptied. Stacks that do not exist are skipped,
# which makes the script safe to re-run after a partial failure.
#
# Usage: destroy-all.sh [--keep-data]
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

keep_data=false
case "${1:-}" in
--keep-data) keep_data=true ;;
"") ;;
*)
  echo "usage: destroy-all.sh [--keep-data]" >&2
  exit 1
  ;;
esac
snapshots_kept=3

for ((i = ${#stacks[@]} - 1; i >= 0; i--)); do
  stack="${stacks[i]}"
  name="$(stack_name "$stack")"
  region="$(stack_region "$stack")"

  if [ "$stack" = "$data_stack" ] && [ "$keep_data" = true ]; then
    echo "Keeping $name: it holds the data"
    continue
  fi
  if [ "$(stack_status "$stack")" = NONE ]; then
    echo "Skipping $name: it does not exist"
    continue
  fi

  outputs="$(stack_outputs "$stack")"
  case "$stack" in
  deployment-02-autojudge)
    # ECS managed termination protection keeps hosts protected from scale-in,
    # which can block the deletion of their Auto Scaling group. Its name is an
    # output of 11-autojudge.
    outputs="$(stack_outputs 11-autojudge)"
    for group in $(jq -r '.AutojudgeAutoScalingGroupName | values' <<<"$outputs"); do
      read -ra instances < <(aws autoscaling describe-auto-scaling-groups \
        --auto-scaling-group-names "$group" \
        --query 'AutoScalingGroups[0].Instances[].InstanceId' --output text) || true
      if [ "${#instances[@]}" -gt 0 ] && [ "${instances[0]}" != None ]; then
        echo "Removing scale-in protection from ${#instances[@]} hosts of $group"
        aws autoscaling set-instance-protection --auto-scaling-group-name "$group" \
          --instance-ids "${instances[@]}" --no-protected-from-scale-in
      fi
    done
    ;;
  06-repositories)
    # Repositories are not emptied on delete: remove their images first.
    # Deleting an image index can leave its child manifests behind, so repeat.
    # The outputs are repository URIs: <registry>/<repository name>.
    for url in $(jq -r '.AutojudgeImage, .CoreImage, .CoreMigrationImage, .FunctionsImage | values' <<<"$outputs"); do
      repository="${url#*/}"
      for _ in 1 2 3 4 5; do
        images="$(aws ecr list-images --repository-name "$repository" --query imageIds --output json)"
        [ "$(jq length <<<"$images")" -gt 0 ] || break
        echo "Deleting $(jq length <<<"$images") images from $repository"
        aws ecr batch-delete-image --repository-name "$repository" --image-ids "$images" >/dev/null
      done
    done
    ;;
  07-storage)
    # CloudFormation cannot delete buckets with objects: empty them first.
    for bucket in $(jq -r '.WebappBucketName | values' <<<"$outputs"); do
      echo "Emptying s3://$bucket"
      aws s3 rm "s3://$bucket" --recursive --only-show-errors
    done
    # Deletion protection blocks the deletion of the database cluster.
    database="$(jq -r '.CoreDBClusterIdentifier // empty' <<<"$outputs")"
    if [ -n "$database" ]; then
      wait_database_status "$database" available
      echo "Turning off the deletion protection of $database"
      aws rds modify-db-cluster --db-cluster-identifier "$database" \
        --no-deletion-protection --apply-immediately >/dev/null
      wait_database_status "$database" available
    fi
    ;;
  15-audit)
    # Stop the trail so no new log files arrive, then empty its bucket.
    empty_audit_trail "$outputs"
    ;;
  "$data_stack")
    for bucket in $(jq -r '.CoreBucketName | values' <<<"$outputs"); do
      echo "Emptying s3://$bucket"
      aws s3 rm "s3://$bucket" --recursive --only-show-errors
    done
    ;;
  esac

  # Secrets Manager could keep deleted secrets for a recovery window, which
  # would block the next deploy from creating them again.
  mapfile -t secrets < <(stack_secrets "$stack")

  echo "Deleting $name"
  aws cloudformation delete-stack --region "$region" --stack-name "$name"
  aws cloudformation wait stack-delete-complete --region "$region" --stack-name "$name"

  force_delete_secrets "${secrets[@]}"
done

# ------------------------------------------------------
# The database snapshot the next deploy is restored from
# ------------------------------------------------------
if [ "$keep_data" = true ]; then
  # Recomputed on every run, so a run that failed after deleting 07-storage
  # still records its final snapshot when it is re-run. A snapshot still being
  # created is not listed as the newest, so wait for all of them first (the
  # waiter never succeeds when there is none).
  if [ "$(aws rds describe-db-cluster-snapshots --db-cluster-identifier "$database_cluster_identifier" \
    --snapshot-type manual --query 'length(DBClusterSnapshots)' --output text)" != 0 ]; then
    aws rds wait db-cluster-snapshot-available \
      --db-cluster-identifier "$database_cluster_identifier" --snapshot-type manual
  fi
  snapshot="$(latest_database_snapshot)"
  if [ -n "$snapshot" ]; then
    echo "Recording $snapshot as the snapshot of the next deploy"
    aws ssm put-parameter --name "$database_snapshot_parameter" --type String \
      --value "$snapshot" --overwrite \
      --description "The Aurora snapshot the next deploy of 07-storage restores the database from" >/dev/null

    for old in $(aws rds describe-db-cluster-snapshots \
      --db-cluster-identifier "$database_cluster_identifier" --snapshot-type manual --output json |
      jq -r --argjson kept "$snapshots_kept" '[.DBClusterSnapshots[] | select(.Status == "available")]
        | sort_by(.SnapshotCreateTime) | reverse | .[$kept:][] | .DBClusterSnapshotIdentifier'); do
      echo "Deleting the old database snapshot $old"
      aws rds delete-db-cluster-snapshot --db-cluster-snapshot-identifier "$old" >/dev/null
    done
  else
    echo "::warning::No database snapshot found; the next deploy creates an empty database"
  fi
else
  aws ssm delete-parameter --name "$database_snapshot_parameter" 2>/dev/null || true
fi

# -------------------------------------------------
# Autojudge AMIs built by Packer, and their snapshots
# -------------------------------------------------
"$repository_dir/deployment/production/scripts/cleanup-amis.sh" none

if [ "$keep_data" = true ]; then
  echo "Production was torn down; its data was kept for the next deploy."
else
  echo "All production stacks and their data were deleted."
fi
