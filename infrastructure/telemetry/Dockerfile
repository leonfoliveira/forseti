# Telemetry images for the AWS environments, built from infrastructure/ with --target.
# Configuration is baked in; environment-specific values come from the ECS task environment.

FROM grafana/loki:3.7.11 AS loki
COPY telemetry/loki/loki.yaml /etc/loki/loki.yaml
CMD ["-config.file=/etc/loki/loki.yaml", "-config.expand-env=true"]

FROM grafana/mimir:3.2.7 AS mimir
COPY telemetry/mimir/mimir.yaml /etc/mimir/mimir.yaml
CMD ["-config.file=/etc/mimir/mimir.yaml", "-config.expand-env=true"]

FROM grafana/tempo:3.1.1 AS tempo
COPY telemetry/tempo/tempo.yaml /etc/tempo/tempo.yaml
CMD ["-target=all", "-config.file=/etc/tempo/tempo.yaml", "-config.expand-env=true"]

FROM grafana/alloy:v1.22.0 AS alloy
COPY telemetry/alloy/config.alloy /etc/alloy/config.alloy
CMD ["run", "/etc/alloy/config.alloy", "--storage.path=/var/lib/alloy/data", "--server.http.listen-addr=0.0.0.0:12345"]

FROM grafana/grafana:13.0.14 AS grafana
COPY development/volumes/grafana/provisioning/dashboards /etc/grafana/provisioning/dashboards
COPY telemetry/grafana/provisioning/datasources /etc/grafana/provisioning/datasources
COPY development/volumes/grafana/dashboards /etc/grafana/dashboards
COPY telemetry/grafana/dashboards /etc/grafana/dashboards
