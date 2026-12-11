# Forseti Judge Platform

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-blue?style=for-the-badge)](https://creativecommons.org/licenses/by-nc/4.0/deed.en)
[![GitHub release (latest by date)](https://img.shields.io/github/v/release/leonfoliveira/forseti?style=for-the-badge&color=blue)](https://github.com/leonfoliveira/forseti/releases)
![GitHub commits since latest release](https://img.shields.io/github/commits-since/leonfoliveira/forseti/latest/main?style=for-the-badge&label=commits%20since%20latest%20release&color=yellow)
[![Regression test](https://img.shields.io/github/actions/workflow/status/leonfoliveira/forseti/regression-test-branch.yaml?branch=main&style=for-the-badge&label=regression)](https://github.com/leonfoliveira/forseti/actions/workflows/regression-test-branch.yaml)
[![Plan](https://img.shields.io/github/actions/workflow/status/leonfoliveira/forseti/plan-production.yaml?branch=main&style=for-the-badge&label=plan)](https://github.com/leonfoliveira/forseti/actions/workflows/plan-production.yaml)
[![Production](https://img.shields.io/website?url=https%3A%2F%2Fapi.forsetijudge.com%2Factuator%2Fhealth&style=for-the-badge&label=production&up_message=up&down_message=down&up_color=brightgreen&down_color=red)](https://api.forsetijudge.com/actuator/health)

Forseti is a platform for running competitive programming contests, with a web
interface, contest management API, and automatic judge.

[demo.webm](https://github.com/user-attachments/assets/6769d522-2265-41c8-b3fb-930961ea8e7b)

## Documentation

Start with the guide that fits your role:

- [Run a contest](documentation/docs/organizers.md)
- Contest guides: [administrator](documentation/docs/admin.md),
  [judge](documentation/docs/judge.md), [staff](documentation/docs/staff.md), [contestant](documentation/docs/contestant.md) or [spectator](documentation/docs/spectator.md)
- [Root operator](documentation/docs/root.md)
- [Developers and contributors](documentation/docs/developers.md)
- [Architecture](documentation/docs/architecture.md) ([production architecture diagram](https://claude.ai/artifact/UTYFSedpP4ixxyEjJP1oBM))
- [Production deployment](documentation/docs/deployment.md)
- [Database](documentation/docs/database.md)
- [Telemetry](documentation/docs/telemetry.md)
- [Design system](https://claude.ai/artifact/7PAUkisgfNxPsE8Uz8Ai8p): UI tokens and component guidelines

The full site is available at [leonfoliveira.github.io/forseti](https://leonfoliveira.github.io/forseti/).

## Contributions

Community contributions are highly welcome! Feel free to open issues and submit **Pull Requests (PRs)** to help improve the platform.

### Requirements

- Python 3.12 for autojudge ([uv](https://docs.astral.sh/uv/) is recommended)
- Java 21 for core ([sdkman](https://sdkman.io/) is recommended)
- Node.js 26 for webapp ([nvm](https://github.com/nvm-sh/nvm) is recommended)
- Docker for AWS emulation and sandboxing

## License

This project is primarily intended for **educational purposes**.  Any commercial exploitation or profit-making activities involving this software are **strictly prohibited**.

Distributed under the **Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)** License. See `LICENSE` for more information.
