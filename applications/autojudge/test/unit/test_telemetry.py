import os
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest
from opentelemetry.proto.collector.logs.v1.logs_service_pb2 import (
    ExportLogsServiceRequest,
)
from opentelemetry.proto.collector.metrics.v1.metrics_service_pb2 import (
    ExportMetricsServiceRequest,
)
from opentelemetry.proto.collector.trace.v1.trace_service_pb2 import (
    ExportTraceServiceRequest,
)


@pytest.mark.parametrize(
    "enabled, version", [(True, None), (True, "1.2.3"), (False, None)]
)
def test_worker_telemetry_exports(enabled, version):
    requests = []

    class Collector(BaseHTTPRequestHandler):
        def do_POST(self):
            requests.append(
                (self.path, self.rfile.read(int(self.headers["Content-Length"])))
            )
            self.send_response(200)
            self.end_headers()

        def log_message(self, format, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Collector)
    thread = threading.Thread(target=server.serve_forever)
    thread.start()
    try:
        environment = os.environ.copy()
        environment.pop("VERSION", None)
        if version is not None:
            environment["VERSION"] = version
        environment.update(
            {
                "ENV": "development",
                "OTEL_SDK_DISABLED": str(not enabled).lower(),
                "OTEL_SERVICE_NAME": "test-autojudge",
                "OTEL_RESOURCE_ATTRIBUTES": "service.namespace=forseti",
                "OTEL_EXPORTER_OTLP_ENDPOINT": (
                    f"http://127.0.0.1:{server.server_port}"
                ),
            }
        )
        script = """
import runpy
from types import SimpleNamespace
from unittest.mock import Mock

from opentelemetry import metrics, trace
from opentelemetry._logs import get_logger_provider
import autojudge.config.env as env_config

env_config.env = env_config.Env(_env_file=None)

import autojudge.worker as worker_module
from autojudge.observability.metrics import submissions_received

config = runpy.run_path("gunicorn.conf.py")
config["post_fork"].__globals__["Worker"] = lambda: SimpleNamespace(
    start=lambda: None, stop=lambda: None
)
config["post_fork"].__globals__["threading"] = SimpleNamespace(
    Thread=lambda **kwargs: SimpleNamespace(start=lambda: None)
)
config["post_fork"](None, SimpleNamespace(pid=123))

submissions_received.add(1)
worker_module.sqs_client = Mock()
worker_module.sqs_client.receive_message.return_value = {"Messages": [{
    "Body": "{}",
    "ReceiptHandle": "receipt",
    "MessageAttributes": {"traceparent": {
        "StringValue": "00-11111111111111111111111111111111-2222222222222222-01"
    }},
}]}
worker = worker_module.Worker()
worker._handle_body = Mock()
worker._receive_messages()

if not config["env"].otel_sdk_disabled:
    trace.get_tracer_provider().force_flush()
    metrics.get_meter_provider().force_flush()
    get_logger_provider().force_flush()
"""
        subprocess.run(
            [sys.executable, "-c", script],
            cwd=Path(__file__).resolve().parents[2],
            env=environment,
            check=True,
            capture_output=True,
            text=True,
            timeout=30,
        )
    finally:
        server.shutdown()
        thread.join()
        server.server_close()

    if not enabled:
        assert requests == []
        return

    messages = {}
    for path, body in requests:
        messages.setdefault(path, []).append(body)

    traces = [
        ExportTraceServiceRequest.FromString(body) for body in messages["/v1/traces"]
    ]
    metrics = [
        ExportMetricsServiceRequest.FromString(body) for body in messages["/v1/metrics"]
    ]
    logs = [ExportLogsServiceRequest.FromString(body) for body in messages["/v1/logs"]]

    resources = [resource for message in traces for resource in message.resource_spans]
    assert any(
        attr.key == "service.name" and attr.value.string_value == "test-autojudge"
        for resource in resources
        for attr in resource.resource.attributes
    )
    assert any(
        attr.key == "service.namespace" and attr.value.string_value == "forseti"
        for resource in resources
        for attr in resource.resource.attributes
    )
    signal_resources = [
        *resources,
        *(resource for message in metrics for resource in message.resource_metrics),
        *(resource for message in logs for resource in message.resource_logs),
    ]
    for resource in signal_resources:
        attributes = {
            attr.key: attr.value.string_value for attr in resource.resource.attributes
        }
        assert attributes["deployment.environment.name"] == "development"
        assert attributes["service.version"] == (version or "latest")
    assert any(
        span.name == "process_message"
        and span.trace_id == bytes.fromhex("11111111111111111111111111111111")
        and span.parent_span_id == bytes.fromhex("2222222222222222")
        for resource in resources
        for scope in resource.scope_spans
        for span in scope.spans
    )
    assert any(
        metric.name == "submissions.received"
        for message in metrics
        for resource in message.resource_metrics
        for scope in resource.scope_metrics
        for metric in scope.metrics
    )
    assert any(
        record.body.string_value == "Received 1 messages from SQS"
        for message in logs
        for resource in message.resource_logs
        for scope in resource.scope_logs
        for record in scope.log_records
    )


@pytest.mark.parametrize("address", ["http://pyroscope:4040", None])
def test_configure_otel_profiling(monkeypatch, address):
    from unittest.mock import patch

    from pyroscope.otel import PyroscopeSpanProcessor

    import autojudge.observability.setup as setup

    monkeypatch.setattr(setup.env, "otel_sdk_disabled", False)
    monkeypatch.setattr(setup.env, "pyroscope_server_address", address)

    with (
        patch.object(setup, "pyroscope") as pyroscope,
        patch.object(setup.trace, "set_tracer_provider"),
        patch.object(setup.metrics, "set_meter_provider"),
        patch.object(setup, "set_logger_provider"),
        patch.object(setup.logging, "getLogger"),
    ):
        providers = setup.configure_otel()

    processors = providers["tracer_provider"]._active_span_processor._span_processors
    has_profiling = any(isinstance(p, PyroscopeSpanProcessor) for p in processors)
    for provider in providers.values():
        provider.shutdown()

    if address is None:
        pyroscope.configure.assert_not_called()
        assert not has_profiling
        return

    pyroscope.configure.assert_called_once_with(
        application_name=setup.env.otel_service_name,
        server_address=address,
        tags={
            "service_namespace": setup.env.otel_service_namespace,
            "version": setup.env.version,
            "environment": setup.env.environment,
        },
    )
    assert has_profiling
