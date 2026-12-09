#!/bin/sh

set -e

export OTEL_RESOURCE_ATTRIBUTES="service.name=autojudge,service.namespace=forseti,service.version=${VERSION:-latest},deployment.environment.name=${ENV:-development},container.id=${HOSTNAME}"

if [ -S "/var/run/docker.sock" ]; then
    echo "Docker socket is available"
else
    echo "WARNING: Docker socket not found at /var/run/docker.sock"
fi

echo "Starting autojudge workers..."
exec gunicorn -c gunicorn.conf.py autojudge.api.http.health_controller:app
