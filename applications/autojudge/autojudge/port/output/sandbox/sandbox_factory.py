from abc import ABC, abstractmethod

from autojudge.domain.program import Program
from autojudge.port.output.sandbox.sandbox import Sandbox


class SandboxFactory(ABC):
    """Creates the sandbox of a program."""

    @abstractmethod
    def create(self, program: Program) -> Sandbox:
        """Create, without starting it, a sandbox for the program."""
