---
name: gh-issue-work
description: Take a GitHub issue and work on it in a new branch created from main.
disable-model-invocation: true
---

# GitHub Issue Work Skill

Take a GitHub issue and implement it in a new branch, following [AGENTS.md](../../../AGENTS.md) and
[CONTRIBUTING.md](../../../CONTRIBUTING.md).

1. If the user gave no issue number or URL, list open issues with `gh issue list --state open --assignee @me` (or all
   open issues if none are assigned), ask which one to work on and stop.
2. Read the issue: `gh issue view <number> --json number,title,body,labels,state,assignees,comments`. If it is closed,
   tell the user and ask whether to continue.
3. If `git status --porcelain` shows uncommitted changes, list them and ask the user to commit or stash them. Do not
   continue until the working tree is clean.
4. Check whether the issue already has a branch or pull request: look for a local or remote branch whose name contains
   `/<number>-` (`git branch -a --list '*/<number>-*'`) and for linked PRs with
   `gh pr list --state open --search "<number>"`. If one exists, show it and ask whether to switch to it instead of
   creating a new one.
5. Update main and create the branch from it:
   - `git switch main && git pull --ff-only`
   - Name the branch `<type>/<number>-<short-kebab-summary>`, such as `fix/40-contest-updated-banner`. Use `fix` for a
     `bug` label or type, `feat` for `enhancement`, `docs` for `documentation`, and otherwise the Conventional Commits
     type that fits (`refactor`, `test`, `chore`).
   - `git switch -c <branch>`
6. Assign the issue to the user if it is unassigned: `gh issue edit <number> --add-assignee @me`.
7. Plan the work: identify the affected applications, read their `AGENTS.md` guides, and check
   [BUSINESS_RULES.md](../../../BUSINESS_RULES.md) and the `contracts/` schemas when the issue touches them. Show the
   user a short plan and ask for confirmation before changing code. Ask about anything the issue leaves ambiguous
   instead of guessing.
8. Implement the change, keeping it focused on the issue. Add or update tests, and keep `BUSINESS_RULES.md` and the
   contract schemas in sync when they are affected. If it is a bug fix, ensure there are tests that would break
   without the fix.
9. Run the focused checks for every affected area, as described in the area guides. Report any check that fails or could
   not be run.
10. Do not commit or push until the user confirms the changes.
11. Update the design and documentation artifacts to reflect the changes made.
12. Summarize what changed, the checks that ran, and any documentation artifact (see [AGENTS.md](../../../AGENTS.md))
    that the change affects.
13. Ask the user whether to build and run the regression tests to ensure that the changes did not introduce any new issues.
