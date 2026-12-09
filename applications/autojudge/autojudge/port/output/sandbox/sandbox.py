from abc import ABC, abstractmethod

from autojudge.domain.run_result import RunResult


class Sandbox(ABC):
    """An isolated environment that compiles and runs one submission."""

    @abstractmethod
    def start(self) -> None:
        """Prepare the environment and copy the code into it."""

    @abstractmethod
    def compile(self) -> None:
        """Compile the code when its language requires it; raise when it fails."""

    @abstractmethod
    def run(self, stdin: str) -> RunResult:
        """Run the code with the input under the submission's limits."""

    @abstractmethod
    def kill(self) -> None:
        """Destroy the environment."""
