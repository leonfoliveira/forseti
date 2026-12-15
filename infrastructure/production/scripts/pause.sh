#!/usr/bin/env bash
#
# Pauses production to save costs, keeping every resource and its data:
#
# 1. Disables the actions of the alarms of 14-alarms, which would report the
#    stopped services.
# 2. Sets CoreMinCount (deployment-01-core) and AutojudgeMinCount
#    (deployment-02-autojudge) to 0, which stops every Core and Autojudge task;
#    the capacity providers then terminate the hosts.
# 3. Disables the schedules of the scheduled functions, which need the
#    database and the NAT instance.
# 4. Stops the database. RDS starts a stopped instance again after 7 days, so
#    the Pause Production workflow runs this script daily with --if-paused.
# 5. Stops the NAT instance, last, because the hosts need it to reach ECS.
#
# The cache, the load balancer, CloudFront, WAF, and the other managed services
# cannot be stopped and keep being billed. resume.sh undoes this.
#
# Every step is skipped when it is already done, so the script can be re-run.
#
# Usage: pause.sh [--if-paused]
#   --if-paused  only stop what was started again, if production is paused
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

if [ "${1:-}" = --if-paused ] && ! is_paused; then
  echo "Production is not paused; nothing to do"
  exit 0
fi

set_alarm_actions disable

set_min_counts 0 0

# The capacity providers remove hosts with no tasks within about 15 minutes.
groups="$(stack_outputs 10-core | jq -r '.CoreAutoScalingGroupName // empty')
$(stack_outputs 11-autojudge | jq -r '.AutojudgeAutoScalingGroupName // empty')"
for group in $groups; do
  for ((attempt = 1; ; attempt++)); do
    count="$(aws autoscaling describe-auto-scaling-groups --auto-scaling-group-names "$group" \
      --query 'length(AutoScalingGroups[0].Instances)' --output text)"
    # None: the group does not exist (no release was deployed yet).
    if [ "$count" = 0 ] || [ "$count" = None ]; then
      echo "$group has no hosts"
      break
    fi
    if [ "$attempt" -gt 60 ]; then
      echo "::warning::$group still has $count hosts after 30 minutes; check its capacity provider"
      break
    fi
    echo "Waiting for the $count hosts of $group to terminate"
    sleep 30
  done
done

set_function_schedules DISABLED

database="$(stack_outputs 07-storage | jq -r '.CoreDBInstanceIdentifier // empty')"
if [ -n "$database" ]; then
  case "$(database_status "$database")" in
  stopped | stopping)
    echo "$database is already stopped"
    ;;
  *)
    aws rds wait db-instance-available --db-instance-identifier "$database"
    echo "Stopping $database"
    aws rds stop-db-instance --db-instance-identifier "$database" >/dev/null
    ;;
  esac
fi

nat="$(nat_instance_id)"
case "$(instance_state "$nat")" in
stopped | stopping)
  echo "NAT instance $nat is already stopped"
  ;;
*)
  aws ec2 wait instance-running --instance-ids "$nat"
  echo "Stopping NAT instance $nat"
  aws ec2 stop-instances --instance-ids "$nat" >/dev/null
  ;;
esac

echo "Production is paused"
