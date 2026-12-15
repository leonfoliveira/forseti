#!/usr/bin/env bash
#
# Checks that a release can be deployed: the infrastructure stacks published
# every SSM parameter the deployment stacks read.
#
# Usage: check-ready.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/../../../infrastructure/production/scripts/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/../../../infrastructure/production/scripts/common.sh"
# shellcheck source=SCRIPTDIR/parameters.sh
source "$(dirname "${BASH_SOURCE[0]}")/parameters.sh"

missing="$(missing_infrastructure_parameters)"
if [ -n "$missing" ]; then
  echo "::error::The infrastructure stacks did not publish these SSM parameters: $(tr '\n' ' ' <<<"$missing")" >&2
  exit 1
fi
echo "The infrastructure is deployed"
