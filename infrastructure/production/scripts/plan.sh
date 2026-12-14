#!/usr/bin/env bash
#
# Shows what deploying production from this checkout would change, by
# comparing the synthesized templates with the deployed ones (cdk diff with the
# CDK lookup role, which only reads). Nothing is deployed.
#
# The release and the autojudge AMI are the deployed ones (the AppVersion and
# AutojudgeAmiId outputs), so the diff shows what the code changes since the
# deployed release would change. Images differ when their sources changed.
#
# Usage: plan.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

APP_VERSION="$(main_output AppVersion)"
AUTOJUDGE_AMI_ID="$(main_output AutojudgeAmiId)"
if [ -z "$APP_VERSION" ] || [ -z "$AUTOJUDGE_AMI_ID" ]; then
  echo "$main_stack is not deployed; the diff shows every resource as new"
  APP_VERSION="${APP_VERSION:-undeployed}"
  AUTOJUDGE_AMI_ID="${AUTOJUDGE_AMI_ID:-ami-00000000000000000}"
fi
export APP_VERSION AUTOJUDGE_AMI_ID ALERT_EMAIL="${ALERT_EMAIL:-}"

resolve_cdk_context
cdk diff --all "${cdk_context[@]}" --method template --fail-on never --no-color
