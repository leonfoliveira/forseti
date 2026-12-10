# Administrator guide

An administrator configures and runs one contest. Open the contest link and
sign in with the credentials supplied by the contest team. A root operator can
also use these pages. Share credentials securely and keep problem test cases
and unrevealed standings private.

## Leaderboard

![Administrator view of the Leaderboard page](img/screens/admin-leaderboard.jpg)

See each contestant's rank, solved count, penalty, and per-problem status.
Toggle unofficial contestants on or off. During a freeze, the page shows the
frozen standings by default; use the unfrozen toggle to inspect current
standings or the revealer to step through changes. These controls do not
unfreeze the contest for participants.

Standings are ordered by problems solved, then lower penalty, then the earlier
time of the last accepted solution. A solved problem contributes the elapsed
minutes to its first accepted submission plus 20 minutes for each earlier
judged non-accepted submission. Compilation errors and submissions the
autojudge failed to judge add no penalty and are not counted as attempts.
Unsolved problems add no penalty.

## Problems

![Administrator view of the Problems page](img/screens/admin-problems.jpg)

See problem letters, titles, time limits, and memory limits. Download each PDF
statement and its CSV test cases. To add or edit problems, use **Settings**.

## Submissions

![Administrator view of the Submissions page](img/screens/admin-submissions.jpg)

See submissions from all contestants, including their time, problem, language,
status, and verdict. Open a row's action menu to download its source, inspect
execution history and available details, or manually change the verdict.
When automatic judging is enabled, a submission not currently being judged can
also be resubmitted for judging.

## Announcements

![Administrator view of the Announcements page](img/screens/admin-announcements.jpg)

Read announcements and create new ones for the contest. Use these for updates
that everyone needs to see.

## Clarifications

![Administrator view of the Clarifications page](img/screens/admin-clarifications.jpg)

When clarifications are enabled, see contestants' questions, including private
questions. Answer an unanswered question; after answering, publish it if the
question and answer should be visible to everyone.

## Print requests

![Administrator view of the Print requests page](img/screens/admin-print-requests.jpg)

When printing is enabled, see contestants' print requests and their statuses.
Print the requested file (a submission's code or a file uploaded for printing)
and mark pending requests completed or refused.

## Settings

![Administrator view of the Settings page, Contest tab](img/screens/admin-settings.jpg)

The page has **Contest**, **Problems**, and **Members** tabs. Save and confirm
changes after editing; reset discards unsaved changes.

- **Contest:** change the slug, title, schedule, optional automatic freeze
  time, allowed IP ranges and languages, and feature switches for automatic
  judging, clarifications, printing, and spectators. Times are displayed in
  the browser's local time zone. Changing the slug changes the contest link.
  The automatic freeze time must be in the future and before the end time.
- **Problems:** add, remove, reorder, and configure up to 20 problems. Supply
  a title, color, time limit in milliseconds (at most 10000), memory limit in
  megabytes (at most 1024), checker, PDF statement, and CSV test cases (one
  test case per row with input and output columns, at most 100 test cases).
  Statements and test case files are limited to 10 MiB each. Problem letters
  follow their order. The **Tokens** checker compares the output with the
  expected output token by token, ignoring extra whitespace and line breaks.
  The **Floating point** checker also accepts numbers within a tolerance (an
  absolute or relative error greater than 0 and at most 1, such as 0.000001);
  other tokens must still match exactly. Changing the checker does not re-judge
  existing submissions.
- **Members:** add, edit, or remove up to 500 contest members and set their
  role, name, login, password, and optional IP restriction. CSV import
  replaces the members currently in the form; review the resulting list
  before saving. Distribute credentials privately.

![Administrator view of the Settings page, Problems tab](img/screens/admin-settings-problems.jpg)

![Administrator view of the Settings page, Members tab](img/screens/admin-settings-members.jpg)

Test-case CSV files require at least one row and exactly two columns per row:
standard input and expected standard output. There is no header; quote CSV
values containing commas, quotes, or newlines. For example, `1,2` is a test
whose input is `1` and expected output is `2`. The webapp currently treats a
trailing newline as an extra empty row, so remove it if validation rejects an
otherwise valid file.

The contest tab also offers **Force Start**, **Force End**, and
**Freeze/Unfreeze**, as appropriate to the contest state. The start time cannot
be edited after the contest starts; the settings form is disabled after it
ends. Coordinate operational changes with the deployment operator before a
live event.

## About

![Administrator view of the About page](img/screens/admin-about.jpg)

See the contest title, start and end times, allowed languages, and whether
automatic judging, clarifications, printing, and spectator access are enabled.
This page is read-only.
