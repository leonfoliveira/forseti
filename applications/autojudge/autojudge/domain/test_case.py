from dataclasses import dataclass


@dataclass(frozen=True)
class TestCase:
    """An input and the output a submission must produce for it.

    `name` is the file name shared by its `<name>.in` and `<name>.ans` files.
    `expected_stdout` is None with the CUSTOM checker, which has no `.ans` files.
    """

    __test__ = False  # Not a pytest test class

    name: str
    stdin: str
    expected_stdout: str | None
