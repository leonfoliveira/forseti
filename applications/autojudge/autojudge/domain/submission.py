from dataclasses import dataclass

from autojudge.domain.checker import Checker
from autojudge.domain.language import Language


@dataclass(frozen=True)
class Submission:
    """A submission to be judged."""

    submission_id: str
    judging_id: str
    """The judging attempt, echoed in the result so core ignores stale attempts."""
    language: Language
    code_id: str
    """The attachment holding the code to be run."""
    code_filename: str
    time_limit_ms: int
    memory_limit_mb: int
    test_cases_id: str
    """The attachment holding the problem's test cases."""
    checker: Checker = Checker()
    """How the output of each run is compared with the expected output."""
