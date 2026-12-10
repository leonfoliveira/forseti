import logging

from autojudge.domain.answer import Answer
from autojudge.domain.checker import (
    CUSTOM_CHECKER_ACCEPTED_EXIT_CODE,
    CUSTOM_CHECKER_WRONG_ANSWER_EXIT_CODE,
    CheckerError,
)
from autojudge.domain.run_result import RunStatus
from autojudge.port.output.sandbox.sandbox import Sandbox

logger = logging.getLogger(__name__)

INPUT_FILENAME = "input"
OUTPUT_FILENAME = "output"
_LOGGED_STDERR_CHARS = 500


class CheckerRunner:
    """Runs a CUSTOM checker, in its own sandbox, to judge the runs of a submission.

    The checker runs only after the run it judges has returned, and the submission
    does not run while the checker does: the two sandboxes never execute code at
    the same time, so the host needs memory for only one run at a time.
    """

    def __init__(self, sandbox: Sandbox):
        self.sandbox = sandbox

    def start(self) -> None:
        """Start the checker's sandbox and compile the checker.

        Raises `CheckerError` when the checker does not compile.
        """

        self.sandbox.start()
        try:
            self.sandbox.compile()
        except Exception as ex:
            raise CheckerError(f"The checker does not compile: {ex}") from ex

    def check(self, stdin: str, stdout: str) -> tuple[Answer, str]:
        """Judge the output of a run for the input, returning the answer and the
        checker's own output.

        The checker runs as `<checker> input output` and must exit with 42 to
        accept or 43 to reject; anything else raises `CheckerError`.
        """

        result = self.sandbox.run(
            "",
            args=(INPUT_FILENAME, OUTPUT_FILENAME),
            files={
                INPUT_FILENAME: stdin.encode(),
                OUTPUT_FILENAME: stdout.encode(),
            },
        )
        checker_output = "\n".join(
            part for part in (result.stdout, result.stderr) if part
        )
        if result.status != RunStatus.TLE:
            if result.exit_code == CUSTOM_CHECKER_ACCEPTED_EXIT_CODE:
                return Answer.ACCEPTED, checker_output
            if result.exit_code == CUSTOM_CHECKER_WRONG_ANSWER_EXIT_CODE:
                return Answer.WRONG_ANSWER, checker_output
        raise CheckerError(
            f"The checker ended with status {result.status} and exit code "
            f"{result.exit_code} instead of {CUSTOM_CHECKER_ACCEPTED_EXIT_CODE} "
            f"or {CUSTOM_CHECKER_WRONG_ANSWER_EXIT_CODE}: "
            f"{(result.stderr or '')[:_LOGGED_STDERR_CHARS]}"
        )

    def kill(self) -> None:
        """Destroy the checker's sandbox."""

        self.sandbox.kill()
