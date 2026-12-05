FROM grafana/loki:3.7.11

COPY ./volumes/loki/loki.yaml /etc/loki/loki.yaml

CMD ["-config.file=/etc/loki/loki.yaml"]
