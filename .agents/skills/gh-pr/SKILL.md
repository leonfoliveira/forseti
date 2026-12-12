---
name: gh-pr
description: Push the current branch and open a GitHub pull request to main, filling the repository pull request template.
disable-model-invocation: true
---

# GitHub Pull Request Skill

Open a pull request from the current branch to `main`, following [CONTRIBUTING.md](../../../CONTRIBUTING.md).

1. If the current branch is `main`, warn the user that direct pushes to `main` are disabled and stop.
2. If `git status --porcelain` shows uncommitted changes, list them and ask the user to commit or stash them. Do not
   continue until the working tree is clean.
3. If the branch already has a pull request (`gh pr view --json url`), push the new commits, give the user its URL and
   stop.
4. Push the branch and set its upstream: `git push -u origin <branch>`.
5. Gather context for the description: `git log --format='%s%n%b' main..HEAD` and `git diff --stat main...HEAD`.
6. Write the body from [.github/pull_request_template.md](../../../.github/pull_request_template.md), replacing every
   HTML comment:
   - **Description**: what changed and why, grouped by application or area.
   - **Screenshots**: screenshots for visible webapp changes, otherwise `N/A`.
   - **Related Issues**: every PR must link an open issue with `Closes #N`. Look for one with
     `gh issue list --state open`; if none matches, ask the user for the issue number, and if there is none, say so.
   - **Additional Notes**: risks, parts that need careful review, and checks that were not run (CONTRIBUTING requires
     regression tests to pass locally before opening a PR).
7. Use a Conventional Commits title that sums up the whole branch, such as `feat: Add ...` or `fix: ...`.
8. Create the PR: `gh pr create --base main --head <branch> --title "<title>" --body-file <file>`.
9. Assign the user as the assignee: `gh pr edit <pr> --add-assignee <user>`.
10. Give the user the PR URL and list any requirement not met, such as a missing linked issue.
11. Follow up the PR workflows to ensure that all CI checks pass and address any issues that arise.
