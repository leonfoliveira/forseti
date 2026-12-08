import json
import logging
import multiprocessing
import os
import urllib.request
from contextlib import contextmanager

logger = logging.getLogger(__name__)


class TaskProtection:
    def __init__(self, agent_uri=None, expires_in_minutes=120):
        self.agent_uri = (
            agent_uri if agent_uri is not None else os.environ.get("ECS_AGENT_URI")
        )
        self.expires_in_minutes = expires_in_minutes
        self._in_progress = multiprocessing.Value("i", 0)

    @contextmanager
    def protect(self):
        with self._in_progress.get_lock():
            self._in_progress.value += 1
            self._update(True)
        try:
            yield
        finally:
            with self._in_progress.get_lock():
                self._in_progress.value -= 1
                if self._in_progress.value == 0:
                    self._update(False)

    def _update(self, enabled):
        if not self.agent_uri:
            return

        body = {"ProtectionEnabled": enabled}
        if enabled:
            body["ExpiresInMinutes"] = self.expires_in_minutes
        request = urllib.request.Request(
            f"{self.agent_uri}/task-protection/v1/state",
            data=json.dumps(body).encode(),
            headers={"Content-Type": "application/json"},
            method="PUT",
        )
        try:
            with urllib.request.urlopen(request, timeout=5) as response:
                result = json.loads(response.read() or b"{}")
            if "failure" in result or "error" in result:
                raise RuntimeError(result.get("failure") or result.get("error"))
            logger.debug(f"Task scale-in protection set to {enabled}")
        except Exception as e:
            logger.warning(f"Failed to set task scale-in protection to {enabled}: {e}")


task_protection = TaskProtection()
