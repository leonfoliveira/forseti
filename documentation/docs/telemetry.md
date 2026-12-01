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
| `OTEL_SERVICE_NAME` | Service name reported with each signal. Autojudge defaults to `autojudge`. |
| `OTEL_RESOURCE_ATTRIBUTES` | Extra resource attributes, such as `environment` and `service.namespace`. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Collector base URL. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | OTLP protocol, `http/protobuf` in the development stack. |
| `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` | Set to `otlp` to export each signal (core). |

The webapp is configured at build time with `VITE_FARO_URL`, the Faro
collector URL.
`VITE_FARO_SERVICE_NAME` and `VITE_FARO_NAMESPACE` default to `webapp` and
`forseti`; `VITE_ENV` sets the environment (default `development`).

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

The development stack uses the following labels consistently across services:

| Label | Values |
| --- | --- |
| `service_name` | `core`, `autojudge`, `webapp` |
| `service_namespace` | `forseti` |
| `environment` | `development` |
| `version` | Release version, default `latest` |

Services use the OpenTelemetry resource attributes `service.name`,
`service.namespace`, and the custom attribute `environment`. Alloy adds matching
underscore-named service resource attributes for trace queries, Loki indexes
`environment` and `version`, and Mimir promotes them to metric labels.
Faro logs receive the same labels at the receiver.

Set `VERSION` for core and autojudge and `VITE_VERSION` at webapp build time.
Both default to `latest`; the development Compose file forwards these variables.
The `version` label is derived from the `service.version` resource attribute
for OTLP signals and from the browser's app version for Faro logs, so clients
running different webapp releases remain distinguishable.

Core and autojudge also report `container.id` from Docker's default `HOSTNAME`
(the short container ID), exposed as the `container_id` label in Loki and Mimir.
Keep Docker's default hostname to retain this identity. Loki stores
`service.instance.id` as structured metadata instead of the `service_instance_id`
index label. Metric instance identity is preserved to distinguish workers and
replicas.

Existing stored telemetry keeps its previous labels; rebuild the webapp and
recreate the affected services to apply the configuration to new data.

The local Grafana setup allows anonymous admin access and is meant only for
development. Each of these services has a Compose healthcheck, and Alloy and
Grafana wait for Loki, Mimir and Tempo to be healthy before starting. The
Loki, Mimir and Tempo images have no shell, so the development Compose file
builds them locally with a static BusyBox copied in for the probe.
