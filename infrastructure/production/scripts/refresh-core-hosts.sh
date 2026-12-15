#!/usr/bin/env bash
#
# Starts an instance refresh of the Core Auto Scaling group (10-core), which
# replaces only the hosts whose launch template version is outdated, for
# example after a new ECS-optimized AMI. It does not wait for the refresh.
#
# Usage: refresh-core-hosts.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

group="$(stack_outputs 10-core | jq -r '.CoreAutoScalingGroupName // empty')"
if [ -z "$group" ]; then
  echo "10-core has no Auto Scaling group; nothing to refresh"
  exit 0
fi

echo "Starting an instance refresh of $group"
aws autoscaling start-instance-refresh \
  --auto-scaling-group-name "$group" \
  --preferences '{"SkipMatching":true,"MinHealthyPercentage":100,"MaxHealthyPercentage":200,"InstanceWarmup":300,"ScaleInProtectedInstances":"Refresh","StandbyInstances":"Terminate"}'
