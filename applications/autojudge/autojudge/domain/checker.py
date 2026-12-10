from dataclasses import dataclass
from enum import StrEnum


class CheckerType(StrEnum):
    """How the output of a run is compared with the expected output."""

    TOKENS = "TOKENS"
    """Whitespace-separated tokens must be equal (case-sensitive)."""
    FLOAT = "FLOAT"
    """Like TOKENS, but numeric tokens may differ within a tolerance."""


@dataclass(frozen=True)
class Checker:
    """The output checker of a problem."""

    type: CheckerType = CheckerType.TOKENS
    float_tolerance: float | None = None
    """Absolute or relative error accepted by the FLOAT checker."""

    def __post_init__(self):
        if self.type == CheckerType.FLOAT:
            if self.float_tolerance is None or not self.float_tolerance > 0:
                raise ValueError("FLOAT checker requires a positive float_tolerance")
        elif self.float_tolerance is not None:
            raise ValueError(f"{self.type} checker does not accept float_tolerance")
