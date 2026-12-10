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
statement and its test cases zip. To add or edit problems, use **Settings**.

## Submissions

![Administrator view of the Submissions page](img/screens/admin-submissions.jpg)

See submissions from all contestants, including their time, problem, language,
status, and verdict. Open a row's action menu to download its source, inspect
execution history and download each execution's output, or manually change the verdict.
When automatic judging is enabled, a submission not currently being judged can
also be resubmitted for judging.

When automatic judging is enabled, **Resubmit submissions** sends many
submissions back to the autojudge at once, for example after fixing a
problem's test cases or after an autojudge outage. Filter by contestant, by
problem, or only the submissions that failed to be judged; with no filter,
every submission of the contest is resubmitted. The chosen submissions go back
to judging and their verdicts are cleared, so confirm only when you are sure:
in a large contest the autojudge may take a while to judge them all again.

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
  megabytes (at most 1024), checker, PDF statement, and a test cases zip (at
  most 100 test cases, see below). Statements, test case zips and checker
  sources are limited to 10 MiB each. Problem letters
  follow their order. The **Tokens** checker compares the output with the
  expected output token by token, ignoring extra whitespace and line breaks.
  The **Floating point** checker also accepts numbers within a tolerance (an
  absolute or relative error greater than 0 and at most 1, such as 0.000001);
  other tokens must still match exactly. The **Custom** checker runs a program
  you upload, for problems with more than one correct output (see
  [Custom checker](#custom-checker)). Changing the checker does not re-judge
  existing submissions. Problems can also be loaded from a
  [problem package](#problem-packages).
- **Members:** add, edit, or remove up to 500 contest members and set their
  role, name, login, password, and optional IP restriction. The roles are
  administrator, judge, staff, [auditor](auditor.md) (read-only access to
  everything but the settings), contestant, and unofficial contestant. Names
  have up to 50 characters, and logins and passwords up to 30. Members can be
  loaded from a CSV file, with one member per line as
  `name,type,login,password,ip`:

  ```text
  Team 1,CONTESTANT,team1,secret
  Alice,JUDGE,alice,secret,10.0.0.5
  ```

  or from a JSON file, an array of objects with those keys:

  ```json
  [
    { "name": "Team 1", "type": "CONTESTANT", "login": "team1", "password": "secret" },
    { "name": "Alice", "type": "JUDGE", "login": "alice", "password": "secret", "ip": "10.0.0.5" }
  ]
  ```

  The type is `ADMIN`, `JUDGE`, `STAFF`, `AUDITOR`, `CONTESTANT`, or
  `UNOFFICIAL_CONTESTANT`, and the IP is optional. Loading a file adds its
  members to the ones in the form. Logins must be unique: if a login in the
  file is already in the form or repeats in the file, nothing is loaded and the
  repeated logins are shown. Review the resulting list before saving.
  Distribute credentials privately.

**Clear All**, on the Problems and Members tabs, removes every problem or member
from the form, without confirmation. Nothing changes until you save, and reset
brings them back.

![Administrator view of the Settings page, Problems tab](img/screens/admin-settings-problems.jpg)

![Administrator view of the Settings page, Members tab](img/screens/admin-settings-members.jpg)

Test cases are uploaded as a `.zip` file. Each test case is a pair of text
files at the root of the zip with the same name: `<name>.in` holds the standard
input and `<name>.ans` the expected standard output. For example:

```text
cases.zip
├── 01.in
├── 01.ans
├── 02.in
└── 02.ans
```

The zip is rejected unless:

- every entry is a `.in` or `.ans` file at its root (no folders, and no other
  files such as `__MACOSX/` or `.DS_Store`, which some zip tools add);
- every `.in` file has a matching `.ans` file, and every `.ans` file a matching `.in` file;
- no file is empty, and every file is UTF-8 text;
- it has at most 100 test cases and at most 64 MiB of uncompressed content.

With the **Custom** checker there are no expected outputs: the zip holds only
`<name>.in` files, and a `.ans` file is rejected. Switching a problem to or
from the custom checker without uploading a new zip checks the current zip
against the new rule.

Names do not have to be numbers. Test cases are judged in the order
`ls -v` (or `sort -V`) lists their files, which compares the numbers inside
names by value: `1, 2, 10` and `case-9, case-10`. Padding numbers with zeros
(`01`, `02`, ..., `10`) gives the same order in every tool.

The output of an execution, downloadable from the submission's execution
history, is a zip with the `<name>.in`, `<name>.ans`, `<name>.out` (the
program's standard output) and `<name>.err` (its standard error) files of each
test case run, in order up to the first failure, plus a `summary.csv` with the
verdict, status, exit code, time and memory of each one. With the custom
checker there is no `<name>.ans`, and `<name>.chk` holds the checker's standard
output and error for each run it judged.

### Problem packages

**Load Package**, on the Problems tab, adds the problems of a package to the
form. A package is a `.zip` with one folder per problem, which may sit inside a
single top-level folder. Problems are added in the order `ls -v` lists their
folders, the same order as test cases (see above). Each folder holds a
`problem.json`, the files it names, and a `tests` folder with the `.in` and
`.ans` files of the test cases, following the test cases zip rules above:

```text
problems.zip
├── A/
│   ├── problem.json
│   ├── statement.pdf
│   ├── Checker.java
│   └── tests/
│       ├── 01.in
│       └── 02.in
└── B/
    ├── problem.json
    ├── statement.pdf
    └── tests/
        ├── 01.in
        └── 01.ans
```

The `problem.json` of `A`:

```json
{
  "title": "Sum",
  "color": "#ff0000",
  "timeLimitMs": 1000,
  "memoryLimitMb": 256,
  "statement": "statement.pdf",
  "checker": {
    "type": "CUSTOM",
    "language": "JAVA_21",
    "file": "Checker.java"
  }
}
```

- `title` and `statement`, the path of the PDF statement in the problem's
  folder, are required.
- `color` (a `#rrggbb` color), `timeLimitMs` and `memoryLimitMb` are optional,
  with the defaults of a new problem: a random color, 1000 ms, and 1024 MB.
- `checker` is optional and defaults to the Tokens checker. Its `type` is
  `TOKENS`, `FLOAT`, or `CUSTOM`, and `floatTolerance` sets the tolerance of
  `FLOAT`. `CUSTOM` also needs `language` (`CPP_17`, `JAVA_21`, `PYTHON_312`,
  or `NODE_22`) and `file`, the path of the checker's source in the problem's
  folder. The source keeps its file name, so a Java checker must be named
  after its public class.

A package that is not a zip, has no `problem.json`, or has a `problem.json`
that is not a JSON object is rejected. Other problems, such as a missing file or
an invalid value, are shown as errors in the form; fix them before saving.

### Custom checker

Choose **Custom** as the checker, then the checker's language (C++ 17, Java 21,
Python 3.12 or Node 22, regardless of the languages the contest allows) and its
source file. The checker is compiled once per submission, in its own sandbox,
and runs after each test case whose run ends normally, as:

```text
<checker> input output
```

where `input` is the test case's `.in` file and `output` is the submission's
standard output, both in the working directory. Its standard input is empty.
The checker must exit with code **42** to accept the output or **43** to reject
it (wrong answer). Runs that exceed the time or memory limit or crash are
judged as usual and do not reach the checker.

Anything else fails the submission instead of judging it: a checker that does
not compile, exits with another code (an uncaught exception exits with 1, for
example), or exceeds its own limits of 10 seconds of CPU time and 1024 MB. The
judge retries it a few times and then marks it as failed; fix the checker and
re-judge the submission. A Java checker's file name must match its public
class, such as `Checker.java` for `public class Checker`.

A checker in Python that accepts the double of the input number:

```python
import sys

n = int(open(sys.argv[1]).read())
tokens = open(sys.argv[2]).read().split()
sys.exit(42 if tokens == [str(2 * n)] else 43)
```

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
