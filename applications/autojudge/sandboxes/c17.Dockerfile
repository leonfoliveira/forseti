ARG VERSION=latest
FROM forseti-sb-base:${VERSION:-latest}

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libc6-dev \
    && rm -rf /var/lib/apt/lists/*

LABEL description="Isolate sandbox with minimal tools and security hardening for code execution with GCC 13"
