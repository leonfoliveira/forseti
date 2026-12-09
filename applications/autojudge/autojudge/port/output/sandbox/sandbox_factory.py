from abc import ABC, abstractmethod

from autojudge.domain.submission import Submission
from autojudge.port.output.sandbox.sandbox import Sandbox


class SandboxFactory(ABC):
    """Creates the sandbox of a submission."""

    @abstractmethod
    def create(self, submission: Submission, code: bytes) -> Sandbox:
        """Create, without starting it, a sandbox for the submission's code."""
