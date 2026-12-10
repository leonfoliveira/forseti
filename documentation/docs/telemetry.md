# Telemetry

Forseti instruments every service with OpenTelemetry. In production the signals
go to AWS: traces to AWS X-Ray, logs and metrics to Amazon CloudWatch, and the
webapp's browser telemetry to CloudWatch RUM. The local and regression stacks
have no telemetry (see [Local and regression stacks](#local-and-regression-stacks)).

This page explains what each service emits, how a request is followed across
services, and where to find the signals.

## Overview

```text
 Browser (webapp)                      ECS task (Core or Autojudge)
 ────────────────                      ─────────────────────────────────────────
 aws-rum-web ──► CloudWatch RUM        application ──OTLP/HTTP──► adot sidecar
     │                                                  :4318         │
     └─ X-Amzn-Trace-Id on API calls ──► Core                        ├─► X-Ray (traces)
                                                                      ├─► CloudWatch Logs (logs)
                                                                      └─► CloudWatch Metrics (EMF)
```

| Service | Instrumentation | Signals |
| --- | --- | --- |
| Core | OpenTelemetry Java agent (`applications/core/opentelemetry-javaagent.jar`), started by `entrypoint.sh`, plus manual metrics and spans through the OpenTelemetry API | Traces, metrics, and logs over OTLP/HTTP |
| Autojudge | OpenTelemetry Python SDK (`autojudge/config/telemetry.py`), Flask instrumentation for the health-check API, plus manual metrics and spans | Traces, metrics, and logs over OTLP/HTTP |
| Webapp | CloudWatch RUM web client (`aws-rum-web`, `src/app/_lib/initializeRum.ts`) | Page loads, web vitals, JavaScript errors, and HTTP requests |

## Configuration

Core and Autojudge read the standard `OTEL_*` variables:

| Variable | Production value | Purpose |
| --- | --- | --- |
| `OTEL_SDK_DISABLED` | `false` | Turns the SDK off (`true` in the Compose stacks). Autojudge defaults to `true`. |
| `OTEL_SERVICE_NAME` | `core` or `autojudge` | Service name of every signal. |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://adot:4318` | OTLP/HTTP endpoint of the collector. Autojudge appends `/v1/<signal>`. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` | OTLP transport. |
| `OTEL_TRACES_EXPORTER`, `OTEL_METRICS_EXPORTER`, `OTEL_LOGS_EXPORTER` | `otlp` | Per-signal exporters. |
| `OTEL_PROPAGATORS` (Core only) | `tracecontext,baggage,xray` | Accepts and emits both W3C and X-Ray trace headers. |

Both entrypoints set `OTEL_RESOURCE_ATTRIBUTES` with `service.name`,
`service.namespace=forseti`, `service.version` (from `VERSION`),
`deployment.environment.name` (from `ENV`), and `container.id`. In production
the collector adds the ECS task, cluster, and container attributes to traces and
logs.

Autojudge exports metrics every 15 seconds; Core uses the Java agent's default
interval.

## Traces

### Following a submission

A submission produces a single trace that crosses every service:

1. The webapp's RUM client adds an `X-Amzn-Trace-Id` header to requests to
   `VITE_API_URL`. Core accepts it (`xray` propagator), so the browser request
   and the Core spans share a trace.
2. The Java agent creates spans for the HTTP request, database queries, Redis
   commands, and AWS SDK calls, including the `SendMessage` to the submission
   queue.
3. `SQSProducer` injects the current trace context into the SQS message
   attributes (W3C `traceparent`, and the X-Ray header).
4. Autojudge extracts it and starts `process_message` as a child of Core's
   trace. The judging spans hang below it, and `publish_result` injects the
   context into the message sent to the judged queue.
5. Core's `SQSConsumer` extracts that context and starts an `sqs.process`
   consumer span, below which the submission update runs.

### Custom spans

| Service | Span | Attributes |
| --- | --- | --- |
| Core | `sqs.process` (consumer), one per SQS message handled | `messaging.system`, `messaging.operation.type`, `messaging.destination.name`, `messaging.message.id` |
| Autojudge | `process_message`, one per SQS message | `messaging.system`, `messaging.operation.type`, `messaging.message.id` |
| Autojudge | `judge_submission` | `submission.id`, `submission.language`, `judge.answer`, `judge.total_test_cases`, `judge.approved_test_cases` |
| Autojudge | `download_attachments` | |
| Autojudge | `sandbox_start` | |
| Autojudge | `sandbox_compile` | |
| Autojudge | `sandbox_run`, one per test case | `test_case.index`, `test_case.name` |
| Autojudge | `checker_start`, with the CUSTOM checker: starts its sandbox and compiles it | |
| Autojudge | `checker_run`, with the CUSTOM checker: one per test case whose run ended OK | |
| Autojudge | `publish_result` | |

Failed spans record the exception and have an error status.

## Metrics

The collector exports metrics in Embedded Metric Format to the metrics log
group, from which CloudWatch creates metrics in the `Forseti` namespace. A
metric's dimensions are its data point attributes plus `service_name` and
`environment`; the collector does not roll up dimensions
(`NoDimensionRollup`), so query a metric with all its dimensions.

### Core

Meter `com.forsetijudge` (`core/util/Metrics.kt`):

| Metric | Type | Unit | Dimensions | Description |
| --- | --- | --- | --- | --- |
| `core.submissions.created` | Counter | | `contestId` | Submissions created. |
| `core.submissions.judged` | Counter | | `contestId`, `answer` | Submissions that received an answer, automatic or manual. |
| `core.submissions.failed` | Counter | | `contestId` | Submissions marked as failed. |
| `core.sqs.messages.produced` | Counter | | `queue`, `result` (`success`, `failure`) | Messages sent to SQS. |
| `core.sqs.messages.processed` | Counter | | `queue`, `result` | Messages consumed from SQS. |
| `core.sqs.messages.duration` | Histogram | s | `queue`, `result` | Time to handle a consumed message. |
| `core.sse.connections` | UpDownCounter | | | Open SSE connections in the task. |

The Java agent also emits its standard metrics, such as
`http.server.request.duration` and the `jvm.*` runtime metrics.

### Autojudge

Meter `forseti.autojudge` (`autojudge/util/metrics.py`):

| Metric | Type | Unit | Dimensions | Description |
| --- | --- | --- | --- | --- |
| `submissions.received` | Counter | | `language` | Submissions taken from the queue. |
| `submissions.in_progress` | UpDownCounter | | `language` | Submissions being judged. |
| `submissions.queue.duration` | Histogram | s | | Time a message waited in the queue (from `SentTimestamp`). |
| `submissions.duration` | Histogram | s | `language`, `answer` | Time to judge a submission, from download to answer. |
| `submissions.judged` | Counter | | `language`, `answer` | Submissions judged. |
| `submissions.failed` | Counter | | `language`, `error_type` | Submissions that raised an error while judging. `CheckerError` marks a CUSTOM checker that did not compile or did not exit with 42 or 43; that message is redelivered and the submission ends `FAILED`. |
| `worker.messages.failed` | Counter | | `error_type` | Messages that could not be processed; they return to the queue. |
| `sandbox.compile.duration` | Histogram | s | `language`, `result` (`ok`, `error`) | Compilation step. |
| `sandbox.run.duration` | Histogram | s | `language`, `status` | Test case run, including container overhead. |
| `sandbox.run.cpu_time` | Histogram | s | `language`, `status` | CPU time reported by Isolate. |
| `sandbox.run.peak_memory` | Histogram | By | `language`, `status` | Peak memory reported by Isolate. |

Autoscaling and alerting do not use these metrics: the Autojudge scaling alarms
read the SQS queue metrics directly (see [Architecture](architecture.md#computing)),
and the `14-alarms` stack watches the AWS metrics of the ALB, ECS, SQS, RDS,
ElastiCache, EC2, and Lambda (see [Deployment](deployment.md)).

## Logs

Both services write logs to the console in `key=value` format and send them to
the collector over OTLP:

- **Core:** Logback's console pattern includes `trace_id` and `span_id`, which
  the OpenTelemetry MDC appender fills in, so a console line can be matched to
  its trace. The Java agent captures the Logback events and exports them.
- **Autojudge:** the root logger has an OpenTelemetry `LoggingHandler`, so
  records carry the active trace and span IDs when exported. The console format
  does not include them.

Log levels are `INFO` by default (`DEBUG` in Autojudge when `DEBUG` is set).

The scheduled Lambda functions (`13-functions`) do not use OpenTelemetry. They
write one JSON object per line (`timestamp`, `level`, `message`, `function`,
`requestId`, and event fields) to `/aws/lambda/forseti-production-<function>`,
kept for 7 days; the Lambda platform lines in the same log group are JSON too.
Lambda logs a failed invocation's error and each invocation's duration in its
platform lines (`START`, `END`, `REPORT`).
`cleanupUncommittedAttachments` logs `Cleaning up uncommitted attachments` with
the `cutoff`, a `warn` line with the `attachmentId` for each attachment it could
not delete, and `Cleaned up uncommitted attachments` with the counts of
attachments `found`, `deleted`, `missing`, `failed`, and `softDeleted`. Failed invocations
appear in the `AWS/Lambda` `Errors` metric of the function, which the
`forseti-production-cleanup-uncommitted-attachments-errors-alarm` of `14-alarms`
watches.

## AWS telemetry stack

The `09-telemetry` stack (`infrastructure/production/stacks/09-telemetry.yaml`)
creates no hosts. It provides:

- The `forseti-production-telemetry-adot-config` SSM parameter with the
  configuration of the AWS Distro for OpenTelemetry (ADOT) collector
  (`AdotConfigParameterArn`). The configuration is inlined in the template, in
  the `AdotConfigParameter` resource.
- The `forseti-production-telemetry-adot-policy` IAM policy, attached to the Core
  and Autojudge task roles (`AdotPolicyArn`).
- The `/otel/forseti-production-telemetry/logs` and
  `/otel/forseti-production-telemetry/metrics` log groups, kept for 7 days
  (`OtelLogsLogGroup` and `OtelMetricsLogGroup`).
- The CloudWatch RUM app monitor of the webapp and its Cognito identity pool
  (`RumAppMonitorId` and `RumIdentityPoolId`).

### ADOT collector sidecars

The Core and Autojudge task definitions (`10-core` and `11-autojudge`) run the
`public.ecr.aws/aws-observability/aws-otel-collector` image as an essential
`adot` container. ECS injects the configuration from SSM as
`AOT_CONFIG_CONTENT`, so the execution roles can read that parameter. The
application containers link to it (bridge network) and start once it is healthy
(health check extension on port 13133), sending OTLP to `http://adot:4318`.

| Pipeline | Processors | Exporter | Destination |
| --- | --- | --- | --- |
| Traces | `resourcedetection` (env, ECS), `batch` | `awsxray` | X-Ray |
| Metrics | `transform/cloudwatch` (adds `service_name` and `environment`), `batch` | `awsemf` | `otel-metrics` stream of the metrics log group, namespace `Forseti` |
| Logs | `resourcedetection` (env, ECS), `batch` | `awscloudwatchlogs` | `otel-logs` stream of the logs log group |

Container output still goes to the `/ecs/forseti-production-core` and
`/ecs/forseti-production-autojudge` log groups (7 days). The collector's own
output is in their `adot/` log streams, and the Core migration's in `migration/`.

To change the collector configuration, edit `AdotConfigParameter` and deploy the
telemetry stack, then force a new deployment of the Core and Autojudge services:
ECS reads the parameter only when a task starts.

### CloudWatch RUM

The app monitor allows every subdomain of the domain (`*.<domain>`), records
errors, performance, and HTTP telemetry for every session, and has X-Ray tracing
on. Browsers get unauthenticated credentials from the Cognito identity pool
(enhanced flow), whose guest role only allows `rum:PutRumEvents` on the app
monitor.

The deploy workflow builds the webapp with `VITE_RUM_APP_MONITOR_ID`,
`VITE_RUM_IDENTITY_POOL_ID`, and `VITE_RUM_REGION` from the stack outputs. The
webapp loads the RUM client lazily and only when all three are set. It adds an
`X-Amzn-Trace-Id` header to requests to `VITE_API_URL`, and the `environment`
session attribute. Core's CORS configuration allows any request header.

## Where to look

| Question | Where |
| --- | --- |
| Why was a request or submission slow? | CloudWatch > X-Ray traces; search by `submission.id` or open the trace from a log line's `trace_id`. |
| How do services call each other? | The X-Ray trace map (or Application Signals, if enabled in the account). |
| How many submissions, and with which answers? | CloudWatch > Metrics > `Forseti`. |
| Is judging keeping up? | `submissions.queue.duration`, `submissions.in_progress`, and the SQS queue metrics. |
| What did a service log? | CloudWatch Logs Insights over the `/otel/...` and `/ecs/...` log groups. |
| Did a scheduled function run, and what did it do? | CloudWatch Logs Insights over `/aws/lambda/forseti-production-<function>`, for example `filter message = "Cleaned up uncommitted attachments"`; the function's `AWS/Lambda` `Errors` metric. |
| What do users see in the browser? | CloudWatch > RUM > `forseti-production-telemetry-rum-app-monitor`. |

Some Logs Insights queries over `/ecs/forseti-production-core`:

```text
# Errors in the last hour
fields @timestamp, @message
| filter @message like /level=ERROR/
| sort @timestamp desc

# Every Core line of one trace
fields @timestamp, @message
| filter @message like /trace_id=<trace id>/
| sort @timestamp asc
```

## Local and regression stacks

The development (`infrastructure/development/`) and regression
(`infrastructure/regression/`) Compose stacks run no collector: Core and
Autojudge start with `OTEL_SDK_DISABLED=true`, and the webapp sends no browser
telemetry because the `VITE_RUM_*` variables are not set.

To inspect signals locally:

1. Run an OTLP collector with a UI, for example
   `docker run -d -p 3000:3000 -p 4318:4318 grafana/otel-lgtm` (Grafana on
   `http://localhost:3000`).
2. In the `core` and `autojudge` services of the Compose file, set
   `OTEL_SDK_DISABLED: false`, `OTEL_EXPORTER_OTLP_PROTOCOL: http/protobuf`,
   and `OTEL_EXPORTER_OTLP_ENDPOINT` to the collector's OTLP/HTTP endpoint as
   seen from the containers (for example `http://host.docker.internal:4318`,
   which on Linux needs `extra_hosts: ["host.docker.internal:host-gateway"]`).
3. Recreate the services with `docker compose up -d core autojudge`, and revert
   the Compose changes before committing.

## Changing telemetry

- Add Core metrics to `Metrics.kt` (recorded through `MetricsCollector` from the
  application layer) and Autojudge metrics to `autojudge/util/metrics.py`.
- Keep attribute values low-cardinality: each distinct combination becomes a
  CloudWatch metric, which is billed.
- Update this page when adding or renaming signals, attributes, or collector
  pipelines.
