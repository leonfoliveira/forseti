---
name: git-clean-branches
description: Delete every local Git branch except main, after listing them and asking for confirmation. Never touches remote branches.
disable-model-invocation: true
---

# Git Clean Branches Skill

Only local branches are deleted. Never delete or push anything to the remote.

1. If there are uncommitted changes, warn the user and stop; prompt them to commit or stash first.
2. Switch to `main`: `git checkout main`.
3. List the local branches that would be deleted, never including `main`:
   `git for-each-ref --format='%(refname:short)' refs/heads/ | grep -vx main`
   If there are none, tell the user and stop.
4. For each branch, note whether it still exists on the remote (`git ls-remote --heads origin <branch>`). A branch
   with no remote copy has work that exists only locally. Show the user the list with these notes.
5. Ask the user to confirm before deleting anything.
6. Delete the confirmed branches with `git branch -D <branch>` (force, because squash-merged branches look unmerged).
7. Report which branches were deleted and any that failed, with the error.
