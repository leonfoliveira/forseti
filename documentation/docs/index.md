# Forseti Judge Platform

Forseti helps organizers run programming contests and lets participants submit
solutions, follow the leaderboard, and communicate with the contest team. It
combines a web interface, a core API, and an automatic judge that runs code in
Docker-based sandboxes.

## Find your starting point

- **Organizers:** [Request a contest](organizers.md).
- **Root operators:** [Manage contests through the API](root.md).
- **Contest team:** Follow the [administrator](admin.md), [judge](judge.md),
  or [staff](staff.md) guide.
- **Contestants:** [Join and participate in a contest](contestant.md).
- **Spectators:** [Follow a contest without an account](spectator.md).
- **Developers and contributors:** [Set up the project and run checks](developers.md).
- **Operators:** Review the
  [infrastructure deployment guide](https://github.com/leonfoliveira/forseti/blob/main/infrastructure/README.md)
  and [production deployment](deployment.md) before deploying or changing an
  environment, and use [telemetry](telemetry.md) to monitor it.

## How a contest works

A root operator creates a contest and an administrator configures its problems
and members, then shares the contest link. During the contest, members submit
source files in an allowed language. The judge evaluates them against the
problem's test cases, and the results appear in the web interface.
Announcements, clarifications, print requests, and spectator access are
available according to the contest settings and your role.

For the system behind these workflows, see the [architecture](architecture.md),
[database](database.md), and [telemetry](telemetry.md) overviews.
