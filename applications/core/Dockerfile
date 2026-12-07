FROM eclipse-temurin:21-jdk AS builder

WORKDIR /app

COPY . .

RUN chmod +x ./gradlew
RUN ./gradlew clean bootJar

# ---- Runner ----

FROM eclipse-temurin:21-jre-alpine AS runner

WORKDIR /app

RUN apk add --no-cache curl

COPY --from=builder /app/build/libs/core.jar core.jar
COPY --from=builder /app/opentelemetry-javaagent.jar opentelemetry-javaagent.jar
ADD --checksum=sha256:c91cc1b4df86633179eede381ed9df181ba100794632534b5f114661440ef075 \
    https://github.com/grafana/otel-profiling-java/releases/download/v2.1.4/pyroscope-otel-javaagent-extension.jar \
    pyroscope-otel-javaagent-extension.jar
COPY ./entrypoint.sh entrypoint.sh

EXPOSE 8080
EXPOSE 8081

RUN chmod +x ./entrypoint.sh
ENTRYPOINT ["./entrypoint.sh"]
