# Forseti Judge Platform

[![License: CC BY-NC 4.0](https://img.shields.io/badge/License-CC_BY--NC_4.0-blue?style=for-the-badge)](https://creativecommons.org/licenses/by-nc/4.0/deed.en)
[![WCAG 2.2 AA](https://img.shields.io/badge/WCAG_2.2-AA-blue?style=for-the-badge)](https://www.w3.org/TR/WCAG22/)
[![GitHub release (latest by date)](https://img.shields.io/github/v/release/leonfoliveira/forseti?style=for-the-badge&color=blue)](https://github.com/leonfoliveira/forseti/releases)
![GitHub commits since latest release](https://img.shields.io/github/commits-since/leonfoliveira/forseti/latest/main?style=for-the-badge&label=commits%20since%20latest%20release&color=yellow)
[![Regression test](https://img.shields.io/github/actions/workflow/status/leonfoliveira/forseti/regression-test-branch.yaml?branch=main&style=for-the-badge&label=regression)](https://github.com/leonfoliveira/forseti/actions/workflows/regression-test-branch.yaml)
[![Plan](https://img.shields.io/github/actions/workflow/status/leonfoliveira/forseti/plan-production-infrastructure.yaml?branch=main&style=for-the-badge&label=plan)](https://github.com/leonfoliveira/forseti/actions/workflows/plan-production-infrastructure.yaml)
[![Production](https://img.shields.io/website?url=https%3A%2F%2Fapi.forsetijudge.com%2Factuator%2Fhealth&style=for-the-badge&label=production&up_message=up&down_message=down&up_color=brightgreen&down_color=red)](https://api.forsetijudge.com/actuator/health)

Forseti is a platform for running competitive programming contests, with a web
interface, contest management API, and automatic judge.

[demo.webm](https://github.com/user-attachments/assets/6769d522-2265-41c8-b3fb-930961ea8e7b)

## Documentation

The documentation is published as Claude artifacts. Start with the guide that fits your role:

- [User guide](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2): run a contest, then the guides for each role:
  [administrator](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#admin), [judge](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#judge), [staff](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#staff),
  [auditor](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#auditor), [contestant](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#contestant), [spectator](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#spectator)
  and [root operator](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2#root)
- [Screens](https://claude.ai/artifact/DmyUzqU1QTXTMh4rRZywE6): mockups of every dashboard page for each member type, plus the home and sign-in pages
- [Developers and contributors](https://claude.ai/artifact/FsDd3aqoUUV1BgcewQQMD4)
- [Production architecture diagram](https://claude.ai/artifact/UTYFSedpP4ixxyEjJP1oBM)
- [Production deployment](https://claude.ai/artifact/QeWMH1reeiSq1gV5RTRNkc)
- [Database](https://claude.ai/artifact/VbpVvo1JdzH6U3LKHFzbwt)
- [Telemetry](https://claude.ai/artifact/DWDjTe1J5MXuqWoqNkZe89)
- [Design system](https://claude.ai/artifact/7PAUkisgfNxPsE8Uz8Ai8p): UI tokens and component guidelines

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
