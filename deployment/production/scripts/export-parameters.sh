#!/usr/bin/env bash
#
# Exports the infrastructure parameters the webapp needs (webapp_parameters in
# parameters.sh) for the following GitHub Actions steps:
# forseti-production-infrastructure-core-endpoint becomes INFRA_CORE_ENDPOINT.
#
# Usage: export-parameters.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/parameters.sh
source "$(dirname "${BASH_SOURCE[0]}")/parameters.sh"

if [ -z "${GITHUB_ENV:-}" ]; then
  echo "::error::export-parameters.sh only runs in GitHub Actions, where GITHUB_ENV is set" >&2
  exit 1
fi

for name in "${webapp_parameters[@]}"; do
  value="$(infrastructure_parameter "$name")"
  printf 'INFRA_%s=%s\n' "$(tr 'a-z-' 'A-Z_' <<<"$name")" "$value" >>"$GITHUB_ENV"
done
