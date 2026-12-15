#!/usr/bin/env bash
#
# Checks that a release can be deployed: every infrastructure stack is
# deployed (Deploy Production Infrastructure), and production is not paused
# (its database and NAT instance would be stopped).
#
# Usage: check-ready.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/../../../infrastructure/production/scripts/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/../../../infrastructure/production/scripts/common.sh"

require_infrastructure
if is_paused; then
  echo "::error::Production is paused (its database and NAT instance are stopped); run Resume Production first" >&2
  exit 1
fi
echo "The infrastructure is deployed and production is running"
