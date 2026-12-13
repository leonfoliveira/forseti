from abc import ABC, abstractmethod
from collections.abc import Mapping, Sequence

from autojudge.domain.run_result import RunResult


class Sandbox(ABC):
    """An isolated environment that compiles and runs one program."""

    @abstractmethod
    def start(self) -> None:
        """Prepare the environment and copy the code into it."""

    @abstractmethod
    def compile(self) -> None:
        """Compile the code when its language requires it.

        Raises `CompilationError` when the compiler rejects the code or exceeds the
        compilation limits; any other error is a failure of the sandbox.
        """

    @abstractmethod
    def run(
        self,
        stdin: str,
        args: Sequence[str] = (),
        files: Mapping[str, bytes] | None = None,
    ) -> RunResult:
        """Run the code with the input under the program's limits.

        `files` are written, by name, to the program's working directory before
        it runs, and `args` are passed to it.
        """

    @abstractmethod
    def kill(self) -> None:
        """Destroy the environment."""
