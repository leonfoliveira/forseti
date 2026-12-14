#!/usr/bin/env bash
#
# Deploys production: builds the images, pushes them to the CDK bootstrap
# repository, and deploys forseti-production-edge and then forseti-production
# with `cdk deploy --all`. Run by the deploy workflow, after `npm ci` in
# infrastructure/production-cdk.
#
# CloudFormation rolls back a stack whose update fails. Parameters keep their
# deployed values (CoreMinCount, AutojudgeMinCount), or their defaults when the
# stack is created.
#
# In GitHub Actions, the outputs of the main stack are exported for the
# following steps as CFN_<output name>.
#
# Usage: APP_VERSION=<release> AUTOJUDGE_AMI_ID=<ami> [ALERT_EMAIL=<email>] deploy.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

resolve_cdk_context
outputs_file="$(mktemp)"
trap 'rm -f "$outputs_file"' EXIT

cdk deploy --all "${cdk_context[@]}" \
  --require-approval never \
  --progress events \
  --outputs-file "$outputs_file"

# Output values are not secret (secrets are referenced by ARN), but each is
# written with a random heredoc delimiter so any value stays intact.
if [ -n "${GITHUB_ENV:-}" ]; then
  delimiter="CFN_OUTPUT_$(openssl rand -hex 16)"
  jq -r --arg stack "$main_stack" --arg d "$delimiter" \
    '.[$stack] // {} | to_entries[] | "CFN_\(.key)<<\($d)\n\(.value)\n\($d)"' \
    "$outputs_file" >>"$GITHUB_ENV"
fi
