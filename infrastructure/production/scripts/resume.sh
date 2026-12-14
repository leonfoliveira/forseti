#!/usr/bin/env bash
#
# Resumes production after pause.sh: starts the NAT instance and the database,
# enables the schedules of the scheduled functions, then sets the CoreMinCount
# and AutojudgeMinCount parameters of forseti-production, which starts the hosts
# and tasks and waits until the services are stable, and enables the actions of
# the alerting alarms again.
#
# Every step is skipped when it is already done, so the script can be re-run.
#
# Usage: resume.sh [<core min count> [<autojudge min count>]]  (defaults 1 and 1)
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

core="${1:-1}"
autojudge="${2:-1}"
if ! [[ "$core" =~ ^[1-9][0-9]*$ && "$autojudge" =~ ^[0-9]+$ ]]; then
  echo "The Core count must be at least 1 and the Autojudge count at least 0" >&2
  exit 1
fi

nat="$(nat_instance_id)"
[ -n "$nat" ] || { echo "$main_stack is not deployed"; exit 1; }
case "$(instance_state "$nat")" in
running | pending)
  echo "NAT instance $nat is already running"
  ;;
*)
  aws ec2 wait instance-stopped --instance-ids "$nat"
  echo "Starting NAT instance $nat"
  aws ec2 start-instances --instance-ids "$nat" >/dev/null
  ;;
esac

database="$(main_output CoreDBInstanceIdentifier)"
if [ -n "$database" ]; then
  case "$(database_status "$database")" in
  stopped | stopping)
    aws rds wait db-instance-stopped --db-instance-identifier "$database"
    echo "Starting $database"
    aws rds start-db-instance --db-instance-identifier "$database" >/dev/null
    ;;
  esac
fi

aws ec2 wait instance-running --instance-ids "$nat"
[ -z "$database" ] || aws rds wait db-instance-available --db-instance-identifier "$database"

set_function_schedules ENABLED

set_min_counts "$core" "$autojudge"

set_alarm_actions enable

echo "Production is running"
