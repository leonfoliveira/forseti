FROM busybox:1.38.0-musl AS busybox
FROM grafana/tempo:3.1.1

COPY --from=busybox /bin/busybox /busybox
COPY ./volumes/tempo/tempo.yaml /etc/tempo/tempo.yaml

USER root

CMD ["-config.expand-env=true", "-target=all", "-config.file=/etc/tempo/tempo.yaml"]
