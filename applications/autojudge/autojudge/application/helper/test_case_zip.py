import csv
import io
import re
import zipfile

from autojudge.application.helper.version_sort import version_sort_key
from autojudge.domain.judge_result import TestCaseOutput
from autojudge.domain.test_case import TestCase

INPUT_EXTENSION = "in"
ANSWER_EXTENSION = "ans"
OUTPUT_EXTENSION = "out"
ERROR_EXTENSION = "err"
CHECKER_EXTENSION = "chk"
SUMMARY_FILENAME = "summary.csv"
MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024

_ENTRY = re.compile(r"^([^/\\]+)\.(in|ans)$")


def parse_test_cases(content: bytes, require_answers: bool = True) -> list[TestCase]:
    """Read the `<name>.in` and `<name>.ans` pairs of a test cases zip.

    Without `require_answers` (the CUSTOM checker), the zip has only `<name>.in`
    files and the cases have no expected output.
    Core validates the zip before accepting it; this raises `ValueError` if it is
    invalid anyway. The cases are returned in the order of `ls -v` on their names.
    """

    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        entries = archive.infolist()
        if sum(entry.file_size for entry in entries) > MAX_UNCOMPRESSED_BYTES:
            raise ValueError("Test cases are too large when uncompressed")

        files: dict[str, dict[str, str]] = {}
        for entry in entries:
            match = _ENTRY.match(entry.filename)
            if entry.is_dir() or not match:
                raise ValueError(f"Unexpected test cases entry: {entry.filename}")
            name, extension = match.groups()
            if not require_answers and extension == ANSWER_EXTENSION:
                raise ValueError(f"Unexpected test cases entry: {entry.filename}")
            try:
                text = archive.read(entry).decode("utf-8")
            except UnicodeDecodeError as ex:
                raise ValueError(f"Test case {entry.filename} is not text") from ex
            files.setdefault(name, {})[extension] = text

    test_cases: list[TestCase] = []
    for name in sorted(files, key=lambda it: version_sort_key(f"{it}.in")):
        pair = files[name]
        # Without answers only .in entries are accepted, so every case has one
        if require_answers and (
            INPUT_EXTENSION not in pair or ANSWER_EXTENSION not in pair
        ):
            raise ValueError(f"Test case {name} does not have both .in and .ans")
        test_cases.append(
            TestCase(
                name=name,
                stdin=pair[INPUT_EXTENSION],
                expected_stdout=pair.get(ANSWER_EXTENSION),
            )
        )
    return test_cases


def write_output(outputs: list[TestCaseOutput]) -> bytes:
    """Zip the input, answer, output and error of each run, plus a summary.

    Runs without an expected output (the CUSTOM checker) have no `.ans` file;
    runs judged by the CUSTOM checker have a `.chk` file with its output.

    `summary.csv` has one row per run, in the order the runs happened.
    """

    summary = io.StringIO(newline="")
    writer = csv.writer(summary)
    writer.writerow(
        [
            "name",
            "answer",
            "status",
            "exit_code",
            "cpu_time_ms",
            "clock_time_ms",
            "peak_memory_kb",
        ]
    )

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as archive:
        for output in outputs:
            archive.writestr(f"{output.name}.{INPUT_EXTENSION}", output.stdin)
            if output.expected_stdout is not None:
                archive.writestr(
                    f"{output.name}.{ANSWER_EXTENSION}", output.expected_stdout
                )
            archive.writestr(f"{output.name}.{OUTPUT_EXTENSION}", output.stdout or "")
            archive.writestr(f"{output.name}.{ERROR_EXTENSION}", output.stderr or "")
            if output.checker_output is not None:
                archive.writestr(
                    f"{output.name}.{CHECKER_EXTENSION}", output.checker_output
                )
            writer.writerow(
                [
                    output.name,
                    output.answer,
                    output.status,
                    output.exit_code,
                    output.cpu_time_ms,
                    output.clock_time_ms,
                    output.peak_memory_kb,
                ]
            )
        archive.writestr(SUMMARY_FILENAME, summary.getvalue())
    return buffer.getvalue()
