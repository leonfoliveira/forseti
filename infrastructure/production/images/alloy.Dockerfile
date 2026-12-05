FROM busybox:1.38.0-musl AS busybox
FROM grafana/alloy:v1.22.0

COPY --from=busybox /bin/busybox /busybox
COPY ./volumes/alloy/config.alloy /etc/alloy/config.alloy

CMD ["run", "/etc/alloy/config.alloy", "--storage.path=/var/lib/alloy/data", "--server.http.listen-addr=0.0.0.0:12345"]
