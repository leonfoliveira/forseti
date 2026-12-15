#!/usr/bin/env bash
#
# Exports the outputs of every deployed production stack for the following
# GitHub Actions steps, as CFN_<output name>, like deploy-stack.sh does for the
# stack it deploys.
#
# Usage: export-outputs.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

if [ -z "${GITHUB_ENV:-}" ]; then
  echo "::error::export-outputs.sh only runs in GitHub Actions, where GITHUB_ENV is set" >&2
  exit 1
fi
export_outputs "$(live_outputs)"
