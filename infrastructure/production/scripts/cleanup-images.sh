#!/usr/bin/env bash
#
# Deletes the images of the CDK bootstrap repository (cdk-forseti-container-assets-*)
# that the deployed forseti-production template does not use, which ECR would
# otherwise keep, and bill, forever. Every image is deleted when the stack does
# not exist.
#
# A later deploy of an older release builds its images again, because CDK
# pushes an image whenever its tag (the hash of its sources) is missing.
#
# Usage: cleanup-images.sh
set -euo pipefail

# shellcheck source=SCRIPTDIR/common.sh
source "$(dirname "${BASH_SOURCE[0]}")/common.sh"

repository="$(assets_repository)"
if ! aws ecr describe-repositories --repository-names "$repository" >/dev/null 2>&1; then
  echo "$repository does not exist; nothing to clean up"
  exit 0
fi

# Image tags are 64 hexadecimal characters (the asset hash) at the end of the
# image URIs of the template, where the account is ${AWS::AccountId}.
used=""
if [ "$(stack_status "$main_stack")" != NONE ]; then
  used="$(aws cloudformation get-template --stack-name "$main_stack" --output json |
    jq -r '.TemplateBody | if type == "string" then . else tojson end' |
    grep -oE "cdk-$cdk_qualifier-container-assets-[^\"]*:[0-9a-f]{64}" | grep -oE '[0-9a-f]{64}$' | sort -u || true)"
fi

# Only tagged images are deleted: the images are single-platform manifests, and
# untagged ones are expired by the lifecycle policy of the bootstrap repository.
images="$(aws ecr list-images --repository-name "$repository" --filter tagStatus=TAGGED \
  --query imageIds --output json |
  jq -c --arg used "$used" '($used | split("\n")) as $keep
    | map(select(.imageTag as $tag | $keep | index($tag) | not))')"
if [ "$(jq length <<<"$images")" -eq 0 ]; then
  echo "No unused images in $repository"
  exit 0
fi
echo "Deleting $(jq length <<<"$images") unused images from $repository"
# batch-delete-image takes at most 100 images.
jq -c '_nwise(100)' <<<"$images" | while read -r batch; do
  aws ecr batch-delete-image --repository-name "$repository" --image-ids "$batch" >/dev/null
done
