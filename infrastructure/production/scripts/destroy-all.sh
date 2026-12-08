#!/usr/bin/env bash
#
# Deletes every production CloudFormation stack, in the reverse order of the
# deploy, plus the resources the deploy creates outside CloudFormation (images
# and the autojudge AMIs).
#
# Stacks that do not exist are skipped, which makes the script safe to re-run
# after a partial failure.
#
# Data is deleted: the application and trail buckets are emptied and the ECR
# images removed. RDS takes a final snapshot (DeletionPolicy: Snapshot, named by
# CloudFormation), which is kept.
#
# Usage: destroy-all.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
scripts_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

for ((i = ${#stacks[@]} - 1; i >= 0; i--)); do
  stack="${stacks[i]}"
  name="$(stack_name "$stack")"
  region="$(stack_region "$stack")"

  if [ "$(stack_status "$stack")" = NONE ]; then
    echo "Skipping $name: it does not exist"
    continue
  fi

  outputs="$(stack_outputs "$stack")"
  case "$stack" in
  10-applications)
    # ECS managed termination protection keeps hosts protected from scale-in,
    # which can block the deletion of their Auto Scaling groups.
    for group in $(jq -r '.CoreAutoScalingGroupName, .AutojudgeAutoScalingGroupName | values' <<<"$outputs"); do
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
    for bucket in $(jq -r '.CoreBucketName, .WebappBucketName | values' <<<"$outputs"); do
      echo "Emptying s3://$bucket"
      aws s3 rm "s3://$bucket" --recursive --only-show-errors
    done
    # Deletion protection blocks the deletion of the database.
    database="$(jq -r '.CoreDBInstanceIdentifier // empty' <<<"$outputs")"
    if [ -n "$database" ]; then
      echo "Turning off the deletion protection of $database"
      aws rds modify-db-instance --db-instance-identifier "$database" \
        --no-deletion-protection --apply-immediately >/dev/null
      aws rds wait db-instance-available --db-instance-identifier "$database"
    fi
    ;;
  12-audit)
    # Stop the trail so no new log files arrive, then empty its bucket.
    trail="$(jq -r '.TrailName // empty' <<<"$outputs")"
    [ -z "$trail" ] || aws cloudtrail stop-logging --name "$trail"
    bucket="$(jq -r '.TrailBucketName // empty' <<<"$outputs")"
    if [ -n "$bucket" ]; then
      echo "Emptying s3://$bucket"
      aws s3 rm "s3://$bucket" --recursive --only-show-errors
    fi
    ;;
  esac

  echo "Deleting $name"
  aws cloudformation delete-stack --region "$region" --stack-name "$name"
  aws cloudformation wait stack-delete-complete --region "$region" --stack-name "$name"
done

# -------------------------------------------------
# Autojudge AMIs built by Packer, and their snapshots
# -------------------------------------------------
"$scripts_dir/cleanup-amis.sh" none

echo "All production stacks were deleted."
