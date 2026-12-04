# Telemetry

Forseti services emit traces, metrics and logs using
[OpenTelemetry](https://opentelemetry.io/) (OTLP). The webapp reports browser
logs and traces with [Grafana Faro](https://grafana.com/oss/faro/). Telemetry
is opt-in: the services export data only when it is enabled and a collector
endpoint is configured.

The development stack and the AWS staging and production environments each
run their own Grafana stack; see [Local telemetry stack](#local-telemetry-stack)
and [AWS telemetry stack](#aws-telemetry-stack).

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

| Service | Metric | Type | Attributes | Description |
| --- | --- | --- | --- | --- |
| core | `core.submissions.created` | Counter | `contestId` | Submissions created. |
| core | `core.submissions.judged` | Counter | `contestId`, `answer` | Submissions judged. |
| core | `core.submissions.failed` | Counter | `contestId` | Submissions that failed. |
| core | `core.sqs.messages.produced` | Counter | `queue`, `result` | Messages sent to SQS. |
| core | `core.sqs.messages.processed` | Counter | `queue`, `result` | Messages consumed from SQS; `result` is `success` or `failure`. |
| core | `core.sqs.messages.duration` | Histogram (s) | `queue`, `result` | Time spent handling an SQS message. |
| core | `core.sse.connections` | UpDownCounter | - | Open server-sent event connections. |
| autojudge | `submissions.received` | Counter | `language` | Submissions received from the queue. |
| autojudge | `submissions.in_progress` | UpDownCounter | `language` | Submissions currently being judged. |
| autojudge | `submissions.queue.duration` | Histogram (s) | - | Time a message waited in the queue before being received. |
| autojudge | `submissions.duration` | Histogram (s) | `language`, `answer` | Submission processing duration. |
| autojudge | `submissions.judged` | Counter | `language`, `answer` | Submissions judged. |
| autojudge | `submissions.failed` | Counter | `language`, `error_type` | Submissions that raised an error while being judged. |
| autojudge | `worker.messages.failed` | Counter | `error_type` | Queue messages that could not be processed and will be redelivered. |
| autojudge | `sandbox.compile.duration` | Histogram (s) | `language`, `result` | Compilation step duration; `result` is `ok` or `error`. |
| autojudge | `sandbox.run.duration` | Histogram (s) | `language`, `status` | Wall time of one test case run, including container overhead. |
| autojudge | `sandbox.run.cpu_time` | Histogram (s) | `language`, `status` | CPU time reported by the sandbox for one test case. |
| autojudge | `sandbox.run.peak_memory` | Histogram (By) | `language`, `status` | Peak memory reported by the sandbox for one test case. |

Core also exposes the metrics collected by the OpenTelemetry Java agent
(`http_server_request_duration`, `jvm_*`, `db_client_connections_*`). In Mimir
the metric names keep the dots replaced by underscores and carry no unit or
`_total` suffix, for example `submissions_judged` and
`core_sqs_messages_duration_bucket`.

Core exports metrics every 60 seconds, so the Mimir data source is provisioned
with a 60 second scrape interval to keep `rate()` windows long enough.

### Traces

Autojudge records a `process_message` span per queue message (continuing the
trace started by core) with child spans for the attachment download, sandbox
start, compilation, each test case run (`test_case.index`) and result
publishing. The `judge_submission` span carries the `submission.id`,
`submission.language` and `judge.answer` attributes and is marked as an error
when judging fails. Core records an `sqs.process` span per consumed message
with the `messaging.destination.name` attribute.

### Logs

- Core and autojudge send their logs through OTLP with the active `trace_id`
  and `span_id`, so Grafana links log lines to their traces.
- Per-request and periodic noise (authentication filter steps, SSE heartbeats,
  empty SQS polls, sandbox output) is logged at `DEBUG` and hidden by default.
- Session identifiers and user code output are not written at `INFO`.
- Failures are logged with their stack trace; queue consumers include the queue
  name and message ID.
- The webapp drops the high-volume `faro.performance.resource` events before
  sending them; web vitals, navigation, exceptions and API call events are
  kept.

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

### Dashboards

Grafana provisions the dashboards in `infrastructure/development/volumes/grafana/dashboards/`
into the `Forseti` folder. They are read-only in the UI; edit the JSON files and
Grafana reloads them within 30 seconds.

| Dashboard | Content |
| --- | --- |
| Forseti / Overview | Submission pipeline across core and autojudge, error logs per service and failed traces. |
| Forseti / Core | HTTP traffic, latency and errors, submissions, SQS, SSE, JVM, database pool, logs and failed traces. |
| Forseti / Autojudge | Throughput, answers, failures, queue wait, judging and sandbox latency, CPU and memory, logs and failed traces. |
| Forseti / Webapp | Sessions, JavaScript exceptions, browser API calls, web vitals and console logs from Faro. |

All dashboards have an `Environment` variable. The log panels also provide
`Level` (core and autojudge) and `Search logs` filters. Log lines expose a
`TraceID` link to Tempo through the Loki data source.

## AWS telemetry stack

The staging and production Terraform stacks deploy the same services with the
`infrastructure/modules/telemetry` module. Each one runs as a single ECS task
on one `m7i-flex.large` EC2 host in the first public subnet. The host has a
fixed private IP (the fourth address of the last `/28` of that subnet, which
AWS never assigns automatically, for example `10.1.0.244` in staging) and the
services reach each other through it.

| Service | Role | Storage |
| --- | --- | --- |
| Alloy | Receives OTLP from core and autojudge and Faro from the webapp; scrapes CloudWatch metrics | - |
| Loki | Stores logs | `<env>-forseti-loki-bucket` |
| Mimir | Stores metrics | `<env>-forseti-mimir-bucket` |
| Tempo | Stores traces | `<env>-forseti-tempo-bucket` |
| Grafana | Dashboards and exploration | - |

- Core and autojudge export traces, metrics and logs over OTLP/HTTP to
  Alloy at `http://<telemetry host IP>:4318`. Tempo's OTLP receiver is
  published on port `4319` of the host because Alloy uses `4317`. Their console logs also stay in
  CloudWatch Logs.
- The webapp is built with `VITE_FARO_URL` set to the `telemetry_faro_url`
  output. One CloudFront distribution, backed by the Core ALB (which only
  accepts CloudFront and routes by a header value specific to this
  distribution), serves Grafana and routes `/collect` to Alloy's Faro receiver.
  The receiver accepts the same browser origins as the API: the webapp
  CloudFront origin plus `CORE_ALLOWED_ORIGINS`.
- Alloy collects CloudWatch metrics (`GetMetricData` requests are billed
  outside the AWS free tier) of the SQS queues, RDS instance,
  ElastiCache cluster, load balancers, ECS services, Autojudge hosts and
  CloudFront distributions tagged with `Project=forseti` and the environment,
  adds the `environment` label and writes them to Mimir. They are named
  `aws_<namespace>_<metric>_<statistic>`, for example
  `aws_sqs_approximate_number_of_messages_visible_maximum`, with the CloudWatch
  dimensions as `dimension_<Name>` labels. CloudWatch metrics arrive with a
  delay of a few minutes.
- Grafana is public at the `grafana_url` output. Anonymous access and sign-up
  are disabled. Sign in as `admin` with the password Terraform generates into
  the `<env>-forseti-grafana-admin-password` SSM Parameter Store SecureString
  (the `grafana_admin_password_parameter_name` output). Grafana keeps no persistent
  state: data sources and dashboards are provisioned, and users, preferences
  and UI changes are lost when its task restarts.
- Loki, Mimir and Tempo keep `telemetry_retention_days` (default 30) of data in
  S3. Recent data that is not yet flushed to S3 lives in the container's
  storage on the host; a task replacement flushes on shutdown, but a crash or
  a host replacement can lose the last few minutes, or up to two hours of
  metrics. Terraform keeps the host on its AMI; replace it deliberately (for
  example with `terraform apply -replace=module.telemetry.aws_instance.host`)
  to pick up a newer ECS-optimized AMI.

The configuration is in `infrastructure/telemetry/`. The deployment builds one
image per service from `infrastructure/telemetry/Dockerfile` with the
configuration baked in, and the ECS task supplies the environment-specific
values (bucket, region, endpoints, origins). The Grafana image provisions the
dashboards in `infrastructure/development/volumes/grafana/dashboards/` plus the
AWS-only `Forseti / AWS` dashboard in `infrastructure/telemetry/grafana/dashboards/`.
Keep the label configuration (the Alloy transform, Loki OTLP attributes and the
Mimir `promote_otel_resource_attributes` list) in sync with the development
stack. `.github/workflows/check-infrastructure.yaml` builds the images and
validates their configuration on pull requests.

| Dashboard | Content |
| --- | --- |
| Forseti / AWS | SQS backlog and message age, RDS, ElastiCache, load balancer and CloudFront traffic and errors, ECS service and Autojudge host utilization. |
