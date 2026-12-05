FROM busybox:1.38.0-musl AS busybox
FROM grafana/loki:3.7.11

COPY --from=busybox /bin/busybox /busybox
COPY ./volumes/loki/loki.yaml /etc/loki/loki.yaml

CMD ["-config.expand-env=true", "-config.file=/etc/loki/loki.yaml"]
