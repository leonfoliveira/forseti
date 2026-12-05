FROM busybox:1.38.0-musl AS busybox
FROM grafana/mimir:3.2.7

COPY --from=busybox /bin/busybox /busybox
COPY ./volumes/mimir/mimir.yaml /etc/mimir/mimir.yaml

CMD ["-config.expand-env=true", "-config.file=/etc/mimir/mimir.yaml", "-distributor.otel-promote-resource-attributes=service.name,service.namespace,environment,container.id,version"]
