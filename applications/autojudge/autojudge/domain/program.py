from dataclasses import dataclass

from autojudge.domain.language import Language


@dataclass(frozen=True)
class Program:
    """Source code to compile and run in a sandbox, under its limits."""

    name: str
    """What the program is, for logs, such as the submission it belongs to."""
    language: Language
    filename: str
    code: bytes
    time_limit_ms: int
    memory_limit_mb: int
