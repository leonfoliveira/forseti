# Telemetry

Forseti instruments every service with OpenTelemetry. In production the signals go
to AWS: traces to AWS X-Ray, logs and metrics to Amazon CloudWatch, and the
webapp's browser telemetry to CloudWatch RUM. The local and regression
stacks have no telemetry.

## Signals

| Service | Instrumentation | Signals |
| --- | --- | --- |
| Core | OpenTelemetry Java agent (`applications/core/opentelemetry-javaagent.jar`), started by `entrypoint.sh` | Traces, metrics, and logs (Logback appender) over OTLP/HTTP |
| Autojudge | OpenTelemetry Python SDK (`autojudge/observability/`) | Traces, metrics, and logs over OTLP/HTTP |
| Webapp | CloudWatch RUM web client (`aws-rum-web`, `src/app/_lib/initializeRum.ts`) | Page loads, web vitals, JavaScript errors, and HTTP requests |

Core and Autojudge read the standard `OTEL_*` variables (`OTEL_SDK_DISABLED`,
`OTEL_SERVICE_NAME`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_PROTOCOL`,
and the per-signal exporters). Their entrypoints set `OTEL_RESOURCE_ATTRIBUTES`
with `service.name`, `service.namespace=forseti`, `service.version` (`VERSION`),
`deployment.environment.name` (`ENV`), and `container.id`. Trace context crosses
the submission queues in SQS message attributes (W3C `traceparent`).

## AWS telemetry stack

The `09-telemetry` stack (`infrastructure/production/stacks/09-telemetry.yaml`)
creates no hosts. It provides:

- The `forseti-production-telemetry-adot-config` SSM parameter with the
  configuration of the AWS Distro for OpenTelemetry (ADOT) collector
  (`AdotConfigParameterArn`).
- The `forseti-production-telemetry-adot-policy` IAM policy, attached to the Core
  and Autojudge task roles (`AdotPolicyArn`).
- The `/otel/forseti-production-telemetry/logs` and
  `/otel/forseti-production-telemetry/metrics` log groups, kept for 7 days
  (`OtelLogsLogGroup` and `OtelMetricsLogGroup`).
- The CloudWatch RUM app monitor of the webapp and its Cognito identity pool
  (`RumAppMonitorId` and `RumIdentityPoolId`).

The collector configuration is inlined in the template, in the `AdotConfigParameter`
resource.

### ADOT collector sidecars

The Core and Autojudge task definitions (`10-applications`) run the
`public.ecr.aws/aws-observability/aws-otel-collector` image as an essential `adot`
container. ECS injects the configuration from SSM as `AOT_CONFIG_CONTENT`, so the
execution roles can read that parameter. The application containers link to it
(bridge network) and start once it is healthy, sending OTLP to
`http://adot:4318`. The collector:

- Adds ECS resource attributes (task, cluster, container) to traces and logs.
- Exports traces to X-Ray (`awsxray`). Core also accepts the X-Ray
  `X-Amzn-Trace-Id` header (`OTEL_PROPAGATORS=tracecontext,baggage,xray`), so
  browser requests and Core spans share a trace.
- Exports metrics in Embedded Metric Format (`awsemf`) to the metrics log group,
  from which CloudWatch creates metrics in the `Forseti` namespace. Their only
  dimensions are the data point attributes plus `service_name` and `environment`.
- Exports logs to the logs log group (`awscloudwatchlogs`).

Container output still goes to the `/ecs/forseti-production-core` and
`/ecs/forseti-production-autojudge` log groups. The collector's own output is in
their `adot/` log streams.

### CloudWatch RUM

The app monitor allows every subdomain of the domain (`*.<domain>`), records
errors, performance, and HTTP telemetry for every session, and has X-Ray tracing
on. Browsers get unauthenticated credentials from the Cognito identity pool (enhanced
flow), whose guest role only allows `rum:PutRumEvents` on the app monitor.

The deploy workflow builds the webapp with `VITE_RUM_APP_MONITOR_ID`,
`VITE_RUM_IDENTITY_POOL_ID`, and `VITE_RUM_REGION` from the stack outputs. The webapp
loads the RUM client lazily and only when all three are set. It adds an
`X-Amzn-Trace-Id` header to requests to `VITE_API_URL`, and the `environment` session
attribute. Core's CORS configuration allows any request header.

### Where to look

- Traces and the service map: CloudWatch > X-Ray traces (or Application Signals,
  if it is enabled in the account).
- Metrics: CloudWatch > Metrics > `Forseti`.
- Logs: CloudWatch Logs Insights over the `/otel/...` and `/ecs/...` log groups.
- Browser telemetry: CloudWatch > RUM > `forseti-production-telemetry-rum-app-monitor`.

## Local and regression stacks

The development (`infrastructure/development/`) and regression
(`infrastructure/regression/`) Compose stacks run no collector: Core and Autojudge
start with `OTEL_SDK_DISABLED=true`, and the webapp sends no browser telemetry because
the `VITE_RUM_*` variables are not set. To inspect signals locally, run an OTLP
collector (for example `grafana/otel-lgtm`), set `OTEL_SDK_DISABLED=false` and
`OTEL_EXPORTER_OTLP_ENDPOINT` to its OTLP/HTTP endpoint (port 4318), and set
`OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf`.
