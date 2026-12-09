---
name: git-commit
description: Commit changes to the local Git repository.
disable-model-invocation: true
---

# Git Commit Skill

Only local branches are committed. Never pull or push anything to the remote.

1. Stage the changes you want to commit using `git add <file>` or `git add .` to stage all changes.
2. Commit the staged changes with `git commit -m "<commit message>"`.
3. Verify the commit with `git log -1` to see the most recent commit.
4. If you need to amend the commit, use `git commit --amend -m "<new commit message>"`.
