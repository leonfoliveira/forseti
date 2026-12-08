---
name: gh_remake_release
description: Delete and recreate the latest GitHub release and tag with the same version to retrigger the deploy-production workflow.
disable-model-invocation: true
---

# GitHub Remake Release Skill

Do the following steps to remake a release:

1. Delete the latest release and tag from the GitHub repository.
2. Recreate the release and tag with the same version as the one you deleted.

This should retrigger the deploy-production workflow for the remade release.
