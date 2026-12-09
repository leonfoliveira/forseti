import logging
import threading

from autojudge.api.http.health_controller import start_flask_app
from autojudge.config.composition import composition
from autojudge.config.env import env
from autojudge.config.telemetry import configure_otel

bind = f"0.0.0.0:{env.port}"
workers = env.workers
worker_class = "sync"
graceful_timeout = 110

logging.basicConfig(
    level=logging.DEBUG if env.debug else logging.INFO,
    format="ts=%(asctime)s level=%(levelname)s logger=%(name)s msg=%(message)s",
)

# Created before forking, so every worker process shares its in-progress count
composition.task_protection

_worker_instances = {}


def when_ready(server):
    logging.info("Starting health-check API...")
    threading.Thread(
        target=start_flask_app,
        daemon=True,
        name="health-api",
    ).start()


def post_fork(server, worker):
    configure_otel()
    logging.info(
        f"Gunicorn worker spawned (pid: {worker.pid}), starting judge worker..."
    )
    instance = composition.create_submission_worker()
    thread = threading.Thread(
        target=instance.start,
        daemon=True,
        name=f"judge-worker-{worker.pid}",
    )
    _worker_instances[worker.pid] = (instance, thread)
    thread.start()


def worker_exit(server, worker):
    logging.info(
        f"Gunicorn worker exiting (pid: {worker.pid}), stopping judge worker..."
    )
    entry = _worker_instances.pop(worker.pid, None)
    if entry:
        instance, thread = entry
        instance.stop()
        thread.join(timeout=graceful_timeout - 5)
