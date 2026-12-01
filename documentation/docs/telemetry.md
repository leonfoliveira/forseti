# Telemetry

Forseti services emit traces, metrics and logs using
[OpenTelemetry](https://opentelemetry.io/) (OTLP). The webapp reports browser
logs and traces with [Grafana Faro](https://grafana.com/oss/faro/). Telemetry
is opt-in: the services export data only when it is enabled and a collector
endpoint is configured.

## Signals by service

| Service | Instrumentation | Signals |
| --- | --- | --- |
| core | OpenTelemetry Java agent (`opentelemetry-javaagent.jar`) plus the OpenTelemetry API for custom metrics and SQS spans | Traces, metrics, logs |
| autojudge | OpenTelemetry Python SDK with OTLP/HTTP exporters | Traces, metrics, logs |
| webapp | Grafana Faro Web SDK | Logs, traces |

Trace context is propagated through the SQS messages between core and
autojudge, so a submission can be followed from the API request to the judge
result. Core also stores the trace ID of the request that caused a session
revision in the database (see [Database](database.md)).

### Custom metrics

| Service | Metric | Type | Description |
| --- | --- | --- | --- |
| core | `core.submissions.created` | Counter | Submissions created (attribute `contestId`). |
| core | `core.submissions.judged` | Counter | Submissions judged (attribute `contestId`). |
| core | `core.submissions.failed` | Counter | Submissions that failed (attribute `contestId`). |
| autojudge | `submissions.received` | Counter | Submissions received from the queue. |
| autojudge | `submissions.duration` | Histogram | Submission processing duration. |
| autojudge | `submissions.judged` | Counter | Submissions judged. |
| autojudge | `submissions.failed` | Counter | Submissions that failed. |

## Configuration

Core and autojudge read the standard OpenTelemetry environment variables:

| Variable | Description |
| --- | --- |
| `OTEL_SDK_DISABLED` | Set to `false` to enable telemetry. Autojudge defaults to disabled. |
| `OTEL_SERVICE_NAME` | Service name reported with each signal. Autojudge defaults to `forseti-autojudge`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Extra resource attributes, such as `deployment.environment.name` and `service.namespace`. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Collector base URL. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | OTLP protocol, `http/protobuf` in the development stack. |
| `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` | Set to `otlp` to export each signal (core). |

The webapp is configured at build time with `VITE_FARO_URL`, the Faro
collector URL.

Autojudge initializes its OpenTelemetry providers in each Gunicorn worker
after it forks. Its submission metrics and processing traces appear after a
submission is handled; health-check requests are excluded from tracing.

Do not commit collector credentials.

## Local telemetry stack

The development Compose file includes a Grafana stack that starts together with
the rest of the development stack:

| Service | Role | Port |
| --- | --- | --- |
| Alloy | Receives OTLP (gRPC `4317`, HTTP `4318`) and Faro (`12347`) data and forwards it | `4317`, `4318`, `12345`, `12347` |
| Tempo | Stores traces | - |
| Mimir | Stores metrics | - |
| Loki | Stores logs | - |
| Grafana | Dashboards and exploration, with anonymous admin access and the three data sources provisioned | `3001` |

After starting the stack as described in [Developers](developers.md), open
Grafana at `http://localhost:3001`.

The local Grafana setup allows anonymous admin access and is meant only for
development. Each of these services has a Compose healthcheck, and Alloy and
Grafana wait for Loki, Mimir and Tempo to be healthy before starting. The
Loki, Mimir and Tempo images have no shell, so the development Compose file
builds them locally with a static BusyBox copied in for the probe.
