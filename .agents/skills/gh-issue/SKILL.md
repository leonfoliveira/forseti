---
name: gh-issue
description: Open a GitHub issue from the user's description, filling the matching repository issue template.
disable-model-invocation: true
---

# GitHub Issue Skill

Open an issue from the description the user gives, following the templates in
[.github/ISSUE_TEMPLATE/](../../../.github/ISSUE_TEMPLATE/).

Always write the issue title and body in English, whatever language the user's description is in. Translate the
description faithfully, without adding or dropping facts. Keep talking to the user in their own language.

1. If the user gave no description, ask for one and stop.
2. Pick the template from the description:
   - [bug_report.md](../../../.github/ISSUE_TEMPLATE/bug_report.md) for something that is broken or behaves wrongly.
   - [feature_request.md](../../../.github/ISSUE_TEMPLATE/feature_request.md) for a new feature, an improvement or a
     change in behavior.

   If it is unclear which one fits, ask the user.

3. Look for duplicates with `gh issue list --state open --search "<keywords>"`. If one matches, show it to the user and
   ask whether to continue.
4. Read the chosen template and gather only the context needed to describe the issue precisely: the affected
   application (see [AGENTS.md](../../../AGENTS.md)), and the related code or rule in
   [BUSINESS_RULES.md](../../../BUSINESS_RULES.md) when the description refers to one. Do not investigate or fix the
   problem.
5. Write the body from the template, without its front matter, keeping every section heading in order and replacing
   every HTML comment:
   - Fill each section from the user's description and the gathered context. Do not invent facts, such as
     reproduction steps, environments, versions or screenshots, that the user did not give.
   - **Bug report**: write **To Reproduce** as a numbered list. Fill **Desktop** and **Smartphone** only with what the
     user said; set the fields of an environment that does not apply or is unknown to `N/A`.
   - **Feature request**: **Problem description** states the problem from the user's point of view, and
     **Solution description** states the expected behavior, not the implementation.
   - Write `N/A` in any section the description does not cover.
6. Write a short, imperative title that sums up the issue, without a Conventional Commits prefix, such as
   `Leaderboard does not unfreeze after the contest ends` or `Allow custom checkers for problems`.
7. Choose labels from `gh label list`: `bug` for a bug report, `enhancement` for a feature request, plus the area
   labels that apply (`core`, `webapp`, `autojudge`, `test`, `documentation`, `accessibility`). Do not create labels.
8. Choose a type between `bug` and `feature` based on the nature of the issue.
9. Show the user the title, labels and body, and ask for confirmation. Apply any requested changes before continuing.
10. Save the body to a temporary file and create the issue:
    `gh issue create --title "<title>" --body-file <file> --label "<label>" --assignee @me`.
11. Give the user the issue URL and list any section left as `N/A` that they may want to complete.
