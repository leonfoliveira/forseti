# Contestant guide

Open the contest link and sign in with the login and password supplied by your
organizer. Before the contest starts, you may see a waiting page. This guide
also applies to unofficial contestants, who do not receive an official rank.
If spectator access is enabled, visitors can enter without signing in to view
the contest, but cannot submit solutions; see the [spectator guide](spectator.md).

## Leaderboard

![Contestant view of the Leaderboard page](img/screens/contestant-leaderboard.jpg)

See ranks, solved counts, penalties, and per-problem statuses. Toggle
unofficial contestants on or off. During a freeze, the shared leaderboard
shows a frozen snapshot rather than recent updates.

Standings are ordered by problems solved, then lower penalty, then the earlier
time of the last accepted solution. A solved problem contributes the elapsed
minutes to its first accepted submission plus 20 minutes for each earlier
judged non-accepted submission. Compilation errors and submissions the
autojudge failed to judge add no penalty and are not counted as attempts.
Unsolved problems add no penalty.

## Problems

![Contestant view of the Problems page](img/screens/contestant-problems.jpg)

See problem letters, titles, time limits, and memory limits, and download the
PDF statements. The page also shows your problem status when your leaderboard
row is available. Read the input and output requirements before submitting.

## Submissions

![Contestant view of the Submissions page](img/screens/contestant-submissions.jpg)

See submission times, contestants, problems, languages, statuses, and
verdicts. Use **Only mine** to focus on your own submissions; you can
download your own source. During a freeze, shared submissions reflect the
frozen view, while your own submissions remain available.

During the contest, select **New submission**, choose a problem and an allowed
language, and upload your source file (up to 10 MiB). Supported languages are
C++17, Java 21, Python 3.12, and Node.js 22, subject to contest settings.
If printing is enabled, use the action menu on your own submission to request
a printout.

**Judging** means evaluation is pending or in progress; **Failed** means the
automatic judge could not complete it. Contact the contest team if a result
does not arrive. Verdicts include Accepted, Wrong Answer, Compilation Error,
Runtime Error, Time Limit Exceeded, and Memory Limit Exceeded. Output is
compared token by token: extra spaces, tabs, blank lines, and Windows line
endings are ignored, but letter case and every other character still matter.
Problems that print real numbers may accept a small absolute or relative error;
the statement should tell you.

## Announcements

![Contestant view of the Announcements page](img/screens/contestant-announcements.jpg)

Read updates posted by the contest team.

## Clarifications

![Contestant view of the Clarifications page](img/screens/contestant-clarifications.jpg)

When clarifications are enabled, read your own questions and answers as well
as published clarifications. During the contest, create a question and
optionally select the relevant problem. Your private questions are visible to
the judging team; they may publish an answered clarification to everyone.

## Print requests

![Contestant view of the Print requests page](img/screens/contestant-print-requests.jpg)

When printing is enabled, see your own print requests and their statuses.
During the contest, create a request from a submission's action menu, or
use **New Print Request** on this page to upload a code file (at most 10 MB)
and have it printed.

## About

![Contestant view of the About page](img/screens/contestant-about.jpg)

See the contest title, start and end times, allowed languages, and whether
automatic judging, clarifications, printing, and spectator access are enabled.
This page is read-only.
