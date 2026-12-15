#!/usr/bin/env bash
#
# Builds the Autojudge AMI of a release with Packer (packer/autojudge.pkr.hcl),
# with the sandbox images tagged with the release version, and prints its ID.
# In GitHub Actions, the ID is also the ami_id output of the step.
#
# Usage: build-ami.sh <version>
set -euo pipefail

version="${1:?usage: build-ami.sh <version>}"
cd "$(dirname "${BASH_SOURCE[0]}")/../packer"

packer init . >&2
packer build \
  -var "app_version=$version" \
  -var "aws_region=${AWS_REGION:-us-east-2}" \
  . >&2

# artifact_id has the form "<region>:<ami id>"
ami_id="$(jq -r '.builds[-1].artifact_id' manifest.json | cut -d: -f2)"
if [[ "$ami_id" != ami-* ]]; then
  echo "::error::Could not read the AMI ID from the Packer manifest" >&2
  exit 1
fi

[ -z "${GITHUB_OUTPUT:-}" ] || echo "ami_id=$ami_id" >>"$GITHUB_OUTPUT"
echo "$ami_id"
