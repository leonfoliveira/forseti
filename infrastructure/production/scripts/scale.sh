#!/usr/bin/env bash
#
# Sets the capacity of a running production, without deploying a new template
# or release: the Aurora capacity and reader (07-storage), the Core task counts
# (deployment-01-core), and the Autojudge host counts (deployment-02-autojudge).
# Each stack is updated with its deployed template and parameters, except
# these; the later deploys keep them. Used by the Scale Up Production and Scale
# Down Production workflows.
#
# The database is changed first, so it has the capacity (and the reader) before
# Core and Autojudge add load. Adding or removing the reader takes about 10
# minutes; the other changes take a few.
#
# Usage: scale.sh <core min> <core max> <autojudge min> <autojudge max>
#   <database min ACUs> <database max ACUs> <database reader: true|false>
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

if [ "$#" -ne 7 ]; then
  echo "usage: scale.sh <core min> <core max> <autojudge min> <autojudge max> <db min> <db max> <db reader>" >&2
  exit 1
fi
core_min="$1" core_max="$2" autojudge_min="$3" autojudge_max="$4"
db_min="$5" db_max="$6" db_reader="$7"

fail() {
  echo "::error::$1" >&2
  exit 1
}

integer='^[0-9]+$'
acus='^[0-9]+(\.5)?$'
[[ "$core_min" =~ $integer && "$core_max" =~ $integer ]] || fail "The Core counts must be whole numbers"
[ "$core_min" -ge 1 ] && [ "$core_max" -ge "$core_min" ] ||
  fail "The Core counts need 1 <= min <= max (got $core_min and $core_max)"
[[ "$autojudge_min" =~ $integer && "$autojudge_max" =~ $integer ]] || fail "The Autojudge counts must be whole numbers"
[ "$autojudge_max" -ge 2 ] && [ "$autojudge_max" -le 20 ] && [ "$autojudge_min" -le "$autojudge_max" ] ||
  fail "The Autojudge counts need 0 <= min <= max and 2 <= max <= 20 (got $autojudge_min and $autojudge_max)"
[[ "$db_min" =~ $acus && "$db_max" =~ $acus ]] || fail "The database capacities must be multiples of 0.5 ACU"
awk -v min="$db_min" -v max="$db_max" 'BEGIN { exit !(min >= 0.5 && max >= 1 && min <= max && max <= 256) }' ||
  fail "The database capacities need 0.5 <= min <= max <= 256 and max >= 1 (got $db_min and $db_max)"
[[ "$db_reader" =~ ^(true|false)$ ]] || fail "The database reader must be true or false"

for stack in 07-storage deployment-01-core deployment-02-autojudge; do
  case "$(stack_status "$stack")" in
  *_COMPLETE) ;;
  NONE) fail "$(stack_name "$stack") does not exist; run Deploy Production first" ;;
  *) fail "$(stack_name "$stack") is $(stack_status "$stack"); wait for it or fix it first" ;;
  esac
done

set_stack_parameters 07-storage \
  "CoreDBMinCapacity=$db_min" "CoreDBMaxCapacity=$db_max" "CoreDBReaderEnabled=$db_reader"
set_stack_parameters deployment-01-core "CoreMinCount=$core_min" "CoreMaxCount=$core_max"
set_stack_parameters deployment-02-autojudge \
  "AutojudgeMinCount=$autojudge_min" "AutojudgeMaxCount=$autojudge_max"

echo "Production runs Core with $core_min to $core_max tasks, Autojudge with $autojudge_min to" \
  "$autojudge_max hosts, and the database with $db_min to $db_max ACUs (reader: $db_reader)"
