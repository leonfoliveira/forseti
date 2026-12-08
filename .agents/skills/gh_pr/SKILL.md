---
name: gh_pr
description: Push the current branch and open a GitHub pull request to main, filling the repository pull request template.
disable-model-invocation: true
---

# GitHub Pull Request Skill

1. Ignore this workflow if current branch is main and warn the user.
2. If there are uncommitted changes, prompt the user to commit them.
3. Push changes to the remote repository.
4. Create a pull request from the current branch to main, filling the pull request template.
