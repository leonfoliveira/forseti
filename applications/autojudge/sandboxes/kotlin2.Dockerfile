ARG VERSION=latest

FROM ubuntu:24.04 AS kotlinc

ARG KOTLIN_VERSION=2.5.0
ARG KOTLIN_SHA256=eed3e0c994d7588d27f74e80c5623a97118006d78ed2c5bb756af97903815a27

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    unzip \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /tmp
RUN curl -fsSL -o kotlinc.zip \
    "https://github.com/JetBrains/kotlin/releases/download/v${KOTLIN_VERSION}/kotlin-compiler-${KOTLIN_VERSION}.zip" \
    && echo "${KOTLIN_SHA256}  kotlinc.zip" | sha256sum -c - \
    && unzip -q kotlinc.zip -d /opt


FROM forseti-sb-base:${VERSION:-latest}

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    openjdk-21-jdk-headless \
    && rm -rf /var/lib/apt/lists/*

COPY --from=kotlinc /opt/kotlinc /opt/kotlinc

ENV JAVA_HOME=/usr/lib/jvm/java-21-openjdk-amd64 \
    PATH=/opt/kotlinc/bin:${PATH}

LABEL description="Isolate sandbox with minimal tools and security hardening for code execution with Kotlin 2.5 on OpenJDK 21"
