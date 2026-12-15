#!/usr/bin/env bash
#
# Builds the Core, migration, Autojudge, and functions images of a release and
# pushes them to their ECR repositories (06-repositories), tagged with the
# release version. ECR tags are immutable, so an image whose tag already exists
# is not built again.
#
# Needs a Docker login to ECR; reads the repository URIs from the infrastructure
# parameters (see parameters.sh).
#
# Usage: build-images.sh <version>
set -euo pipefail

version="${1:?usage: build-images.sh <version>}"
repository_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
# shellcheck source=SCRIPTDIR/parameters.sh
source "$(dirname "${BASH_SOURCE[0]}")/parameters.sh"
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

core_image="$(infrastructure_parameter core-image)"
core_migration_image="$(infrastructure_parameter core-migration-image)"
autojudge_image="$(infrastructure_parameter autojudge-image)"
functions_image="$(infrastructure_parameter functions-image)"

push_image "$core_image" applications/core
push_image "$core_migration_image" \
  -f deployment/production/images/core_migration.Dockerfile \
  applications/core/src/main/resources/migration
push_image "$autojudge_image" applications/autojudge
# Lambda only accepts single-platform image manifests, without attestations.
push_image "$functions_image" --platform linux/amd64 --provenance=false applications/functions
