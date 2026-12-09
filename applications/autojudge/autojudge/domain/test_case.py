from dataclasses import dataclass


@dataclass(frozen=True)
class TestCase:
    """An input and the output a submission must produce for it."""

    __test__ = False  # Not a pytest test class

    stdin: str
    expected_stdout: str
