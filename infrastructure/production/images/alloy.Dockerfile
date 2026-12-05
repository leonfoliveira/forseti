FROM grafana/alloy:v1.22.0

COPY ./volumes/alloy/config.alloy /etc/alloy/config.alloy

CMD ["run", "/etc/alloy/config.alloy", "--storage.path=/var/lib/alloy/data", "--server.http.listen-addr=0.0.0.0:12345"]
