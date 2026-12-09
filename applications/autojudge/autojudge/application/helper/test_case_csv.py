import csv
import io

from autojudge.domain.judge_result import TestCaseDetail
from autojudge.domain.test_case import TestCase


def parse_test_cases(content: bytes) -> list[TestCase]:
    """Read CSV test cases, one (input, expected output) row each.

    Rows with fewer than two columns are skipped.
    """

    reader = csv.reader(io.StringIO(content.decode("utf-8"), newline=""))
    return [
        TestCase(stdin=row[0], expected_stdout=row[1])
        for row in reader
        if len(row) >= 2
    ]


def write_details(details: list[TestCaseDetail]) -> bytes:
    """Write the details of the runs as CSV rows."""

    output = io.StringIO(newline="")
    writer = csv.writer(output)
    for idx, detail in enumerate(details):
        writer.writerow(
            [
                idx,
                detail.stdin,
                detail.stdout,
                detail.stderr,
                detail.expected_stdout,
                detail.answer,
            ]
        )
    return output.getvalue().encode("utf-8")
