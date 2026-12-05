FROM grafana/grafana:13.0.14

COPY ./volumes/grafana/provisioning /etc/grafana/provisioning
COPY ./volumes/grafana/dashboards /etc/grafana/dashboards
