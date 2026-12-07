FROM grafana/otel-lgtm:0.42.0

COPY --chmod=444 ./volumes/otel-lgtm/otelcol-config.yaml /otel-lgtm/otelcol-config.yaml
COPY --chmod=444 ./volumes/otel-lgtm/loki-config.yaml /otel-lgtm/loki-config.yaml
COPY --chmod=444 ./volumes/otel-lgtm/prometheus.yaml /otel-lgtm/prometheus.yaml
COPY --chmod=444 ./volumes/otel-lgtm/grafana-dashboards.yaml /otel-lgtm/grafana/conf/provisioning/dashboards/forseti.yaml
COPY --chmod=444 ./volumes/otel-lgtm/dashboards /otel-lgtm/forseti-dashboards

EXPOSE 3000
EXPOSE 4317
EXPOSE 4318
EXPOSE 12347

HEALTHCHECK --timeout=5s --interval=15s --start-period=30s --retries=5 \
  CMD /otel-lgtm/docker/healthcheck.sh