# Documentation agent guide

This directory contains the MkDocs site published with the production deployment.

## Layout

- `mkdocs.yml`: site configuration, navigation, theme, and version metadata.
- `docs/index.md`: platform overview.
- `docs/organizers.md`, `docs/root.md`, `docs/admin.md`, `docs/judge.md`,
  `docs/staff.md`, `docs/auditor.md`, `docs/contestant.md`, and
  `docs/spectator.md`: contest setup
  and role workflows.
- `docs/developers.md`: local setup and contribution checks.
- `docs/architecture.md`: services, infrastructure, availability, and pausing.
- `docs/deployment.md`: production AWS configuration of Core and Autojudge,
  the release workflow, and the Autojudge AMI.
- `docs/database.md`: database tables and relationships.
- `docs/telemetry.md`: OpenTelemetry and CloudWatch RUM signals (custom spans
  and metrics catalog), trace propagation, the AWS telemetry stack (ADOT,
  X-Ray, CloudWatch), and local inspection.
- `docs/img/` and `docs/css/`: diagrams, page screenshots (`docs/img/screens/`,
  JPEG, named `<role>-<page>.jpg`), and site styling.

## Editing

- Verify technical descriptions against the relevant application code,
  migrations, and infrastructure; documentation can become outdated.
- Use relative links and image paths that resolve from the Markdown file. Update
  `mkdocs.yml` navigation when adding or renaming pages.
- Keep diagrams consistent with the system they describe. Do not edit generated
  `site/` output.

## Building

From `documentation/`, run:

```bash
mkdocs build
mkdocs serve
```

CI installs `mkdocs` and `mkdocs-material`, builds with `VERSION` set to the
release tag, and publishes `documentation/site/` to GitHub Pages in
`.github/workflows/deploy-production.yaml`. The default version is `latest`.
