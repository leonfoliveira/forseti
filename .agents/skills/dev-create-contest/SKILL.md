---
name: dev-create-contest
description: Create a contest in the local development environment (Docker Compose with Floci).
---

# Dev Create Contest Skill

The user may ask for a specific slug, if not provided, use `contest` as the default slug.

1. Ensure the local development environment is running: `docker compose up -d --wait --wait-timeout 180`. Check the status with `docker compose ps -a` and verify that all services are healthy.
2. Get a root session_id and csrf_token by logging in as the root user. For example:

```bash
curl -c cookies.txt -X POST http://localhost:8080/v1/root:sign-in \
    -H "Content-Type: application/json" \
    -d '{
        "password": "forsetijudge"
      }'

csrf_token=$(grep csrf_token cookies.txt | awk '{print $7}')
session_id=$(grep session_id cookies.txt | awk '{print $7}')
```

3. Use the core API to create a contest by sending a POST request to `http://localhost:8080/v1/contests` with the contest details in the request body. For example:

```bash
curl -X POST http://localhost:8080/contests \
    -H "Content-Type: application/json" \
    -H "X-CSRF-Token: $csrf_token" \
    -H "Cookie: session_id=$session_id" \
    -d '{
        "slug": "{slug}",
        "title": "New Contest",
        "languages": [
          "C_17",
          "CPP_17",
          "JAVA_21",
          "KOTLIN_2",
          "PYTHON_312",
          "NODE_22"
        ],
        "startAt": "2099-01-01T00:00:00Z",
        "endAt": "2099-01-02T00:00:00Z"
      }'
```

4. Verify that the contest was created successfully by sending a GET request to `http://localhost:8080/v1/contests/slug/{contestSlug}`. For example:

```bash
curl -X GET http://localhost:8080/v1/contests/slug/contest \
    -H "X-CSRF-Token: $csrf_token" \
    -H "Cookie: session_id=$session_id"
```
