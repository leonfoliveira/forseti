FROM python:3.12.16-alpine as builder

COPY --from=ghcr.io/astral-sh/uv:0.13.8 /uv /usr/local/bin/uv

WORKDIR /app

RUN apk add --no-cache curl

# Install the locked runtime dependencies, without the dev group, into the image's Python
COPY pyproject.toml uv.lock ./
RUN UV_PROJECT_ENVIRONMENT=/usr/local UV_PYTHON_DOWNLOADS=never \
    uv sync --locked --no-dev --no-cache

COPY ./autojudge autojudge
COPY entrypoint.sh entrypoint.sh
COPY gunicorn.conf.py gunicorn.conf.py

EXPOSE 8082

RUN chmod +x ./entrypoint.sh
ENTRYPOINT ["./entrypoint.sh"]
