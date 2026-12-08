---
name: gh-remake-release
description: Delete and recreate the latest GitHub release and tag with the same version to retrigger the deploy-production workflow.
disable-model-invocation: true
---

# GitHub Remake Release Skill

Republish the latest release so that `.github/workflows/deploy-production.yaml`, which runs when a release is
published, deploys it again.

1. Find the latest release: `gh release list --limit 1`. Save its tag, title, notes
   (`gh release view <tag> --json name,body,targetCommitish`) and the commit the tag points to
   (`git rev-list -n 1 <tag>` after `git fetch --tags`).
2. Show the user the tag, title and commit, and ask them to confirm. Deleting the release starts nothing, but
   recreating it deploys to production.
3. Delete the release and its tag: `gh release delete <tag> --cleanup-tag --yes`. Also delete the local tag:
   `git tag -d <tag>`.
4. Recreate the release on the same commit, with the same tag, title and notes:
   `gh release create <tag> --target <commit> --title "<title>" --notes-file <file> --latest`.
5. Confirm that the deploy started: `gh run list --workflow deploy-production.yaml --limit 1`. Give the user the run
   URL.

If only a deploy rerun is needed, without changing the release, suggest `gh workflow run deploy-production.yaml`
instead. The workflow also accepts `workflow_dispatch`.
