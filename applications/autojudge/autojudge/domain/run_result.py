from dataclasses import dataclass
from enum import StrEnum
from typing import Optional


class RunStatus(StrEnum):
    """How a sandboxed run of a submission ended."""

    OK = "OK"
    TLE = "TLE"
    MLE = "MLE"
    RE = "RE"


@dataclass(frozen=True)
class RunResult:
    """The outcome of running a submission against one input."""

    exit_code: int
    status: RunStatus
    cpu_time_ms: int
    clock_time_ms: int
    peak_memory_kb: int
    stdout: Optional[str]
    stderr: Optional[str]
