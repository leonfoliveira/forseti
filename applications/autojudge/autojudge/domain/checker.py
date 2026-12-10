from dataclasses import dataclass
from enum import StrEnum

from autojudge.domain.language import Language

CUSTOM_CHECKER_TIME_LIMIT_MS = 10_000
"""The CPU time limit of each run of a CUSTOM checker, whatever the problem's."""
CUSTOM_CHECKER_MEMORY_LIMIT_MB = 1024
"""The memory limit of each run of a CUSTOM checker, whatever the problem's."""
CUSTOM_CHECKER_ACCEPTED_EXIT_CODE = 42
"""The exit code with which a CUSTOM checker accepts an output."""
CUSTOM_CHECKER_WRONG_ANSWER_EXIT_CODE = 43
"""The exit code with which a CUSTOM checker rejects an output."""


class CheckerType(StrEnum):
    """How the output of a run is compared with the expected output."""

    TOKENS = "TOKENS"
    """Whitespace-separated tokens must be equal (case-sensitive)."""
    FLOAT = "FLOAT"
    """Like TOKENS, but numeric tokens may differ within a tolerance."""
    CUSTOM = "CUSTOM"
    """The problem's checker program decides, from the input and the output."""


class CheckerError(Exception):
    """The CUSTOM checker could not judge: it did not compile or misbehaved.

    The submission cannot be judged, so it must fail rather than get a verdict.
    """


@dataclass(frozen=True)
class CustomChecker:
    """The source code of a CUSTOM checker.

    It is run as `<checker> <input file> <output file>` and exits with
    `CUSTOM_CHECKER_ACCEPTED_EXIT_CODE` or `CUSTOM_CHECKER_WRONG_ANSWER_EXIT_CODE`.
    """

    code_id: str
    """The attachment holding the checker's source code."""
    filename: str
    language: Language


@dataclass(frozen=True)
class Checker:
    """The output checker of a problem."""

    type: CheckerType = CheckerType.TOKENS
    float_tolerance: float | None = None
    """Absolute or relative error accepted by the FLOAT checker."""
    custom: CustomChecker | None = None
    """The program of the CUSTOM checker."""

    def __post_init__(self):
        if self.type == CheckerType.FLOAT:
            if self.float_tolerance is None or not self.float_tolerance > 0:
                raise ValueError("FLOAT checker requires a positive float_tolerance")
        elif self.float_tolerance is not None:
            raise ValueError(f"{self.type} checker does not accept float_tolerance")
        if self.type == CheckerType.CUSTOM:
            if self.custom is None:
                raise ValueError("CUSTOM checker requires its program")
        elif self.custom is not None:
            raise ValueError(f"{self.type} checker does not accept a program")
