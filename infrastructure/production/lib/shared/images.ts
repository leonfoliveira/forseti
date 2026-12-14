import * as path from "node:path";

import * as cdk from "aws-cdk-lib";
import * as ecrAssets from "aws-cdk-lib/aws-ecr-assets";
import type { Construct } from "constructs";

import { REPOSITORY_ROOT } from "./base";

/**
 * The container images of the applications, built from the repository by
 * `cdk deploy` and pushed to the CDK bootstrap repository, tagged with the hash
 * of their sources: an image whose sources did not change is not built again.
 * Hosts and Lambda run on x86_64.
 */

/** Files a developer machine has that the images never copy, so they do not change the hash. */
const LOCAL_FILES = [".git", ".idea", ".vscode", ".env", "node_modules", "coverage"];

export function applicationImage(
  scope: Construct,
  id: string,
  application: string,
  exclude: string[] = [],
): ecrAssets.DockerImageAsset {
  return new ecrAssets.DockerImageAsset(scope, id, {
    directory: path.join(REPOSITORY_ROOT, "applications", application),
    platform: ecrAssets.Platform.LINUX_AMD64,
    exclude: [...LOCAL_FILES, ...exclude],
    displayName: application,
  });
}

export function coreImage(scope: Construct): ecrAssets.DockerImageAsset {
  return applicationImage(scope, "CoreImage", "core", [".gradle", ".kotlin", "build"]);
}

/**
 * The Flyway image with the Core migrations, from
 * infrastructure/production/images/core_migration.Dockerfile. The migrations
 * folder is a named build context, outside the asset's directory, so its
 * contents are added to the hash.
 */
export function coreMigrationImage(scope: Construct): ecrAssets.DockerImageAsset {
  const migrations = path.join(REPOSITORY_ROOT, "applications", "core", "src", "main", "resources", "migration");
  return new ecrAssets.DockerImageAsset(scope, "CoreMigrationImage", {
    directory: path.join(REPOSITORY_ROOT, "infrastructure", "production", "images"),
    file: "core_migration.Dockerfile",
    buildContexts: { migration: migrations },
    extraHash: cdk.FileSystem.fingerprint(migrations),
    platform: ecrAssets.Platform.LINUX_AMD64,
    displayName: "core-migration",
  });
}

export function autojudgeImage(scope: Construct): ecrAssets.DockerImageAsset {
  return applicationImage(scope, "AutojudgeImage", "autojudge", [
    ".venv",
    ".coverage",
    ".pytest_cache",
    "htmlcov",
    "**/__pycache__",
  ]);
}

/** The directory of the functions image, which DockerImageCode builds. */
export const FUNCTIONS_DIRECTORY = path.join(REPOSITORY_ROOT, "applications", "functions");
