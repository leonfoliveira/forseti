#!/usr/bin/env bash
#
# Applies one Terraform stack and exports its outputs for the following GitHub
# Actions steps, as TF_VAR_<output name>. A stack consumes the outputs of the
# previous ones by declaring variables with the same names.
#
# Usage: apply-stack.sh <stack directory name>, e.g. apply-stack.sh 02-network
set -euo pipefail

stack="${1:?usage: apply-stack.sh <stack>}"
dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../stacks/$stack" && pwd)"

terraform -chdir="$dir" init
terraform -chdir="$dir" apply -auto-approve

outputs="$(terraform -chdir="$dir" output -json)"

# `terraform output -json` prints sensitive values in plain text: mask them
# before they reach the environment of later steps.
while IFS= read -r value; do
  [ -n "$value" ] || continue
  value="${value//'%'/'%25'}"
  echo "::add-mask::$value"
done < <(jq -r 'to_entries[] | select(.value.sensitive) | .value.value | tostring' <<<"$outputs")

# Strings are written as-is; lists, maps and numbers as JSON, which Terraform
# accepts as HCL for TF_VAR_* values. The heredoc form keeps any value intact.
if [ -n "${GITHUB_ENV:-}" ]; then
  delimiter="TF_OUTPUT_$(openssl rand -hex 16)"
  jq -r --arg d "$delimiter" '
    to_entries[]
    | "TF_VAR_\(.key)<<\($d)\n\(.value.value | if type == "string" then . else tojson end)\n\($d)"
  ' <<<"$outputs" >>"$GITHUB_ENV"
fi
