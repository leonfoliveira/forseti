#!/usr/bin/env bash
#
# Deregisters the autojudge AMIs built by Packer that are no longer needed and
# deletes their EBS snapshots, which are what AWS bills for.
#
# Kept: the AMI given as argument (the one just deployed) and any AMI still
# used by an instance that is not terminated.
#
# Usage: cleanup-amis.sh <AMI ID to keep>
set -euo pipefail

keep="${1:?usage: cleanup-amis.sh <ami id to keep>}"

# AMIs that instances still run on, or could be started from again.
in_use="$(aws ec2 describe-instances \
  --filters "Name=instance-state-name,Values=pending,running,stopping,stopped" \
  --query 'Reservations[].Instances[].ImageId' \
  --output text)"

# The tags set by infrastructure/production/packer/autojudge.pkr.hcl.
images="$(aws ec2 describe-images \
  --owners self \
  --filters "Name=tag:Project,Values=forseti" "Name=tag:Application,Values=autojudge" \
  --query 'Images[].ImageId' \
  --output text)"

for image in $images; do
  if [ "$image" = "$keep" ] || grep -qw -- "$image" <<<"$in_use"; then
    echo "Keeping $image"
    continue
  fi

  # Read the snapshots first: they can no longer be looked up once the AMI is
  # gone, and they cannot be deleted while it is registered.
  snapshots="$(aws ec2 describe-images \
    --image-ids "$image" \
    --query 'Images[].BlockDeviceMappings[].Ebs.SnapshotId' \
    --output text)"

  echo "Deregistering $image"
  aws ec2 deregister-image --image-id "$image"

  for snapshot in $snapshots; do
    [ "$snapshot" != "None" ] || continue
    echo "Deleting snapshot $snapshot"
    aws ec2 delete-snapshot --snapshot-id "$snapshot"
  done
done
