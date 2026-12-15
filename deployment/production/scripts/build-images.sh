#!/usr/bin/env bash
#
# Builds the Core, migration, Autojudge, and functions images of a release and
# pushes them to their ECR repositories (06-repositories), tagged with the
# release version. ECR tags are immutable, so an image whose tag already exists
# is not built again.
#
# Needs a Docker login to ECR and the repository URIs as CFN_CoreImage,
# CFN_CoreMigrationImage, CFN_AutojudgeImage, and CFN_FunctionsImage (see
# infrastructure/production/scripts/export-outputs.sh).
#
# Usage: build-images.sh <version>
set -euo pipefail

version="${1:?usage: build-images.sh <version>}"
repository_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
cd "$repository_dir"

push_image() {
  local image="$1"
  shift
  if aws ecr describe-images --repository-name "${image#*/}" \
    --image-ids "imageTag=$version" >/dev/null 2>&1; then
    echo "$image:$version already exists and tags are immutable; skipping"
    return
  fi
  docker build -t "$image:$version" "$@"
  docker push "$image:$version"
}

push_image "${CFN_CoreImage:?}" applications/core
push_image "${CFN_CoreMigrationImage:?}" \
  -f deployment/production/images/core_migration.Dockerfile \
  applications/core/src/main/resources/migration
push_image "${CFN_AutojudgeImage:?}" applications/autojudge
# Lambda only accepts single-platform image manifests, without attestations.
push_image "${CFN_FunctionsImage:?}" --platform linux/amd64 --provenance=false applications/functions
