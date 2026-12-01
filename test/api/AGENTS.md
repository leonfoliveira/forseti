# Bruno API collection agent guide

This directory is the `forseti` Bruno collection for the core HTTP API. The
collection contains requests for authentication, contests, attachments,
submissions, dashboards, SSE, and other features, grouped by directory.

## Using the collection

- Open `test/api/` as a collection in Bruno and select an environment from
  `environments/`. Use development against a running core service for local
  checks; see `infrastructure/AGENTS.md` for the development environment.
- Confirm the selected API URL and the effect of each request before sending it.
  Staging and production requests can change real data.
- Requests can depend on session cookies, CSRF tokens, IDs, and signed URLs.
  Authenticate with the appropriate role and run prerequisite requests first;
  inspect their pre-request and post-response variables.
- Upload requests use local files; check the configured file path for your
  machine. Sample files are in `test/files/`.
- SSE requests use `Accept: text/event-stream` and may remain open.

## Editing requests

- Follow the existing `.bru` structure and feature folders. Preserve request
  names used by `bru.runRequest`, variable names, and request ordering when
  changing dependent flows.
- `collection.bru` defines collection-level defaults; `bruno.json` configures
  filesystem access and the allowed script modules.
- Keep requests aligned with core endpoints, payloads, and response fields.
  Update dependent scripts and variables when contracts change.
- Never commit real credentials, session tokens, or signed URLs.
- Manually exercise affected requests against an appropriate environment when
  feasible; the collection does not replace automated core tests.
