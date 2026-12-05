FROM grafana/mimir:3.2.7

COPY ./volumes/mimir/mimir.yaml /etc/mimir/mimir.yaml

CMD ["-config.file=/etc/mimir/mimir.yaml", "-distributor.otel-promote-resource-attributes=service.name,service.namespace,environment,container.id,version"]
