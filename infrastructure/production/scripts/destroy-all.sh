#!/usr/bin/env bash
#
# Deletes production: the forseti-production stack, then forseti-production-edge,
# plus what the deploy creates outside them (the images in the CDK bootstrap
# repository and the autojudge AMIs). The CDK bootstrap stacks are kept.
#
# Stacks that do not exist are skipped, which makes the script safe to re-run
# after a partial failure.
#
# Data is deleted: the application and trail buckets are emptied and the images
# removed. RDS takes a final snapshot (RemovalPolicy SNAPSHOT, named by
# CloudFormation), which is kept.
#
# Usage: destroy-all.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

delete_stack() {
  local name="$1" region="$2"
  echo "Deleting $name"
  aws cloudformation delete-stack --region "$region" --stack-name "$name"
  aws cloudformation wait stack-delete-complete --region "$region" --stack-name "$name"
}

if [ "$(stack_status "$main_stack")" = NONE ]; then
  echo "Skipping $main_stack: it does not exist"
else
  outputs="$(stack_outputs "$main_stack")"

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

  # CloudFormation cannot delete buckets with objects: empty them first. Stop
  # the trail first so no new log files arrive.
  trail="$(jq -r '.TrailName // empty' <<<"$outputs")"
  [ -z "$trail" ] || aws cloudtrail stop-logging --name "$trail"
  for bucket in $(jq -r '.CoreBucketName, .WebappBucketName, .TrailBucketName | values' <<<"$outputs"); do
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

  delete_stack "$main_stack" "$AWS_REGION"
fi

if [ "$(stack_status "$edge_stack" "$edge_region")" = NONE ]; then
  echo "Skipping $edge_stack: it does not exist"
else
  delete_stack "$edge_stack" "$edge_region"
fi

# With the stack gone, every image is unused.
"$scripts_dir/cleanup-images.sh"

# Autojudge AMIs built by Packer, and their snapshots.
"$scripts_dir/cleanup-amis.sh" none

echo "Production was deleted."
