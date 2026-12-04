# Root operator guide

Root have the same permissions as an administrator (see [administrator guide](admin.md)) 
plus additional capabilities. They can list, create, and delete contests through the core HTTP API. 
These operations affect the selected installation; check the API URL before sending
requests, especially in staging or production. The
[Bruno collection](https://github.com/leonfoliveira/forseti/tree/main/test/api)
provides `authentication/authenticate_root` and the `contest/find_all`,
`contest/create`, and `contest/delete` requests.

## Authenticate

Send `POST /v1/root:sign-in` with `Content-Type: application/json`:

```json
{"password": "<root-password>"}
```

Keep the returned `session_id` cookie for subsequent requests. The response
body also contains `csrfToken`; send its value in the `X-CSRF-TOKEN` header
for create and delete requests. Bruno stores the token from the authentication
response; ensure its cookie handling is enabled. Replace the sample password
in the Bruno request with the appropriate environment's credential. Do not
commit credentials, session cookies, or tokens. Signing in again as root,
including through the webapp, invalidates the previous root session; re-run
authentication in Bruno before using it again.

## List contests

Send `GET /v1/contests` with the root session cookie. The response is a list of
contests, including each contest's `id`, `slug`, title, and schedule. Use the
ID, not the slug, in the delete request.

## Create a contest

Send `POST /v1/contests` with the root session cookie, CSRF header, and JSON
body. For example, replace the values below with the intended contest:

```json
{
  "slug": "example-contest",
  "title": "Example Contest",
  "languages": ["CPP_17", "JAVA_21", "PYTHON_312", "NODE_22"],
  "startAt": "2099-01-01T10:00:00Z",
  "endAt": "2099-01-01T15:00:00Z"
}
```

The slug must be unique; use letters, numbers, and hyphens, with at most 30
characters. The slugs `assets`, `error`, `locales`, and `public` are reserved
for webapp paths and are rejected regardless of letter case. Choose at least one language. The start must be in the future, and
the end must be after the start. The response contains the new contest's
`id` and `slug`. Creation does not create
an administrator: open `https://<webapp-host>/<contest-slug>`, sign in with
the root login `root`, and add an admin in **Settings > Members**. Save and
confirm, then securely provide the contest link and admin credentials to the
organizer. See the [administrator guide](admin.md) for configuration.

## Delete a contest

Only a contest that has not started can be deleted. Confirm the target and
coordinate with its organizer before sending `DELETE /v1/contests/{contestId}`
with the root session cookie and CSRF header. A successful response is
`204 No Content`.
