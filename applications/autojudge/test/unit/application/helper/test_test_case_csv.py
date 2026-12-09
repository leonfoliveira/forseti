from autojudge.application.helper.test_case_csv import parse_test_cases, write_details
from autojudge.domain.answer import Answer
from autojudge.domain.judge_result import TestCaseDetail
from autojudge.domain.run_result import RunStatus
from autojudge.domain.test_case import TestCase


def test_parse_test_cases_skips_short_rows():
    content = '1 2,3\n"a\nb",c\nonlycolumn\n\n'.encode()

    assert parse_test_cases(content) == [
        TestCase(stdin="1 2", expected_stdout="3"),
        TestCase(stdin="a\nb", expected_stdout="c"),
    ]


def test_parse_test_cases_keeps_carriage_returns_inside_quotes():
    assert parse_test_cases(b'"a\r\nb",c\r\n') == [
        TestCase(stdin="a\r\nb", expected_stdout="c")
    ]


def test_write_details_writes_one_row_per_run():
    detail = TestCaseDetail(
        exit_code=1,
        status=RunStatus.RE,
        cpu_time_ms=1,
        clock_time_ms=2,
        peak_memory_kb=3,
        stdin="1 2\n",
        stdout=None,
        stderr="boom",
        expected_stdout="3",
        answer=Answer.RUNTIME_ERROR,
    )

    row = ',"1 2\n",,boom,3,RUNTIME_ERROR\r\n'
    assert write_details([detail, detail]).decode() == "0" + row + "1" + row
