import json
import logging
import multiprocessing
import urllib.request
from collections.abc import Generator
from contextlib import contextmanager
from typing import Optional

from autojudge.port.output.protection.task_protection import TaskProtection

logger = logging.getLogger(__name__)


class ECSTaskProtection(TaskProtection):
    """ECS task scale-in protection, set through the ECS agent.

    The count of submissions being judged lives in shared memory: create it before
    forking, so the protection covers every worker process of the task. Without an
    agent URI (local, regression) it does nothing, and agent failures are only
    logged.
    """

    def __init__(self, agent_uri: Optional[str], expires_in_minutes: int = 120):
        self.agent_uri = agent_uri
        self.expires_in_minutes = expires_in_minutes
        self._in_progress = multiprocessing.Value("i", 0)

    @contextmanager
    def protect(self) -> Generator[None]:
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

    def _update(self, enabled: bool) -> None:
        if not self.agent_uri:
            return

        body: dict[str, object] = {"ProtectionEnabled": enabled}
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
