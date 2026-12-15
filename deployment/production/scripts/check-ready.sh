#!/usr/bin/env bash
#
# Checks that a release can be deployed: the infrastructure published every SSM
# parameter the deployment stacks read (Deploy Production Infrastructure), and
# production is not paused (its database and NAT instance would be stopped).
#
# Usage: check-ready.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/../../../infrastructure/production/scripts/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/../../../infrastructure/production/scripts/common.sh"
# shellcheck source=SCRIPTDIR/parameters.sh
source "$(dirname "${BASH_SOURCE[0]}")/parameters.sh"

missing="$(missing_infrastructure_parameters)"
if [ -n "$missing" ]; then
  echo "::error::The infrastructure is not deployed; run Deploy Production Infrastructure first. Missing SSM parameters: $(tr '\n' ' ' <<<"$missing")" >&2
  exit 1
fi
if is_paused; then
  echo "::error::Production is paused (its database and NAT instance are stopped); run Resume Production first" >&2
  exit 1
fi
echo "The infrastructure is deployed and production is running"
