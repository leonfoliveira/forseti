# HTTP and SSE API contracts

JSON Schemas (draft 2020-12) of the HTTP API and the SSE events between core and
the webapp. Core produces the responses and SSE payloads and consumes the
requests; the webapp does the opposite.

| Path | Contents |
| --- | --- |
| `common.schema.json` | Shared `$defs`: `uuid`, `dateTime`, enums, contest settings, attachment references |
| `response/*.schema.json` | Response bodies; `title` is the core DTO class |
| `request/*.schema.json` | Request bodies; `title` is the core request class |
| `sse/*.schema.json` | SSE payloads without a response DTO of their own (`CONTEST_UPDATED`, `CONTEST_UNFROZEN`) |
| `endpoints.json` | Every route: method, path, request and response schemas, SSE room |
| `sse.json` | Every SSE room kind, the events sent to it and each event's payload schema. An event may carry a different payload in each room (`CONTEST_UPDATED` sends the public contest to `contest-waiting`) |

## Conventions

- Objects set `additionalProperties: false`, so a renamed or added field fails the
  tests on both sides.
- Core serializes `null`. Nullable fields are left out of `required` and typed
  `[T, "null"]`, so the webapp may also omit them.
- Dates are UTC ISO-8601 strings with milliseconds (`dateTime`).
- An endpoint's `response` is a schema path, `{ "type": "array", "items": path }`, or
  `null` for no body.
- An endpoint's optional `query` maps each query parameter to its description. List
  endpoints take `before`, the id of the oldest item already received, and return the
  next page of up to 50 older items, newest first.

## Tests

Core (`applications/core/src/test/kotlin/com/forsetijudge/core/contract/`):

- `ApiContractTest` validates the schema examples, matches the enums with the
  Kotlin enums, validates DTOs built from entities and models against every
  response schema, deserializes every request example strictly into its request
  class, and compares `endpoints.json` and `sse.json` with the controllers,
  `SSE` and `SSERoomBuilder`.
- The SSE listener tests validate every message they capture with
  `ApiContract.assertSseMessage`.

Webapp (`applications/webapp/test/contract/ApiContract.test.ts`):

- validates the schema examples and the typed response and request mocks of
  `test/mock/response/MockDTOs.ts`, matches the enums of `src/domain/enumerate/`,
  and checks that the SSE listeners subscribe only to events core sends to their
  room.

Change a contract here first, then update core and the webapp, along with the
Bruno collection in `test/api/` when a route changes.
