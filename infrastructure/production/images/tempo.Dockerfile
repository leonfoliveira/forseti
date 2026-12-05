FROM grafana/tempo:3.1.1

COPY ./volumes/tempo/tempo.yaml /etc/tempo/tempo.yaml

USER root

CMD ["-target=all", "-config.file=/etc/tempo/tempo.yaml"]
