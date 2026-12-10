import csv
import io
import zipfile
from dataclasses import replace

import pytest

from autojudge.application.helper import test_case_zip
from autojudge.application.helper.test_case_zip import parse_test_cases, write_output
from autojudge.domain.answer import Answer
from autojudge.domain.judge_result import TestCaseOutput
from autojudge.domain.run_result import RunStatus
from autojudge.domain.test_case import TestCase


def make_zip(files: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, content in files.items():
            archive.writestr(name, content)
    return buffer.getvalue()


def test_parse_test_cases_pairs_files_in_version_order():
    content = make_zip(
        {
            "10.in": b"10\n",
            "2.ans": b"4\n",
            "10.ans": b"20\n",
            "2.in": b"2\n",
            "a.b.in": b"x",
            "a.b.ans": b"y\r\n",
        }
    )

    assert parse_test_cases(content) == [
        TestCase(name="2", stdin="2\n", expected_stdout="4\n"),
        TestCase(name="10", stdin="10\n", expected_stdout="20\n"),
        TestCase(name="a.b", stdin="x", expected_stdout="y\r\n"),
    ]


@pytest.mark.parametrize(
    "files",
    [
        {"1.in": b"1", "1.ans": b"1", "notes.txt": b"x"},
        {"1.in": b"1", "1.ans": b"1", "dir/2.in": b"1", "dir/2.ans": b"1"},
        {"1.in": b"1", "1.ans": b"1", "dir/": b""},
        {".in": b"1", ".ans": b"1"},
    ],
)
def test_parse_test_cases_rejects_unexpected_entries(files):
    with pytest.raises(ValueError, match="Unexpected test cases entry"):
        parse_test_cases(make_zip(files))


@pytest.mark.parametrize("files", [{"1.in": b"1"}, {"1.ans": b"1"}])
def test_parse_test_cases_rejects_incomplete_pairs(files):
    with pytest.raises(ValueError, match="does not have both"):
        parse_test_cases(make_zip(files))


def test_parse_test_cases_rejects_non_text():
    with pytest.raises(ValueError, match="1.in is not text"):
        parse_test_cases(make_zip({"1.in": b"\xff\xfe", "1.ans": b"1"}))


def test_parse_test_cases_rejects_large_uncompressed_content(monkeypatch):
    monkeypatch.setattr(test_case_zip, "MAX_UNCOMPRESSED_BYTES", 3)

    with pytest.raises(ValueError, match="too large"):
        parse_test_cases(make_zip({"1.in": b"12", "1.ans": b"12"}))


def test_parse_test_cases_accepts_content_at_the_size_limit(monkeypatch):
    monkeypatch.setattr(test_case_zip, "MAX_UNCOMPRESSED_BYTES", 4)

    assert len(parse_test_cases(make_zip({"1.in": b"12", "1.ans": b"12"}))) == 1


def test_parse_test_cases_rejects_invalid_zip():
    with pytest.raises(zipfile.BadZipFile):
        parse_test_cases(b"1,2\n")


def output(name: str, **overrides) -> TestCaseOutput:
    base = TestCaseOutput(
        name=name,
        exit_code=0,
        status=RunStatus.OK,
        cpu_time_ms=1,
        clock_time_ms=2,
        peak_memory_kb=3,
        stdin="1 2\n",
        stdout="3\n",
        stderr="",
        expected_stdout="3\n",
        answer=Answer.ACCEPTED,
    )
    return replace(base, **overrides)


def test_write_output_zips_each_run_and_a_summary():
    content = write_output(
        [
            output("2"),
            output(
                "10",
                exit_code=1,
                status=RunStatus.RE,
                stdout=None,
                stderr="boom",
                answer=Answer.RUNTIME_ERROR,
            ),
        ]
    )

    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        assert archive.namelist() == [
            "2.in",
            "2.ans",
            "2.out",
            "2.err",
            "10.in",
            "10.ans",
            "10.out",
            "10.err",
            "summary.csv",
        ]
        assert archive.read("2.in") == b"1 2\n"
        assert archive.read("2.ans") == b"3\n"
        assert archive.read("2.out") == b"3\n"
        assert archive.read("10.out") == b""
        assert archive.read("10.err") == b"boom"
        summary = list(csv.reader(io.StringIO(archive.read("summary.csv").decode())))

    assert summary == [
        [
            "name",
            "answer",
            "status",
            "exit_code",
            "cpu_time_ms",
            "clock_time_ms",
            "peak_memory_kb",
        ],
        ["2", "ACCEPTED", "OK", "0", "1", "2", "3"],
        ["10", "RUNTIME_ERROR", "RE", "1", "1", "2", "3"],
    ]


def test_write_output_creates_a_valid_zip():
    content = write_output([output("1")])

    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        assert archive.testzip() is None


def test_parse_test_cases_without_answers_reads_only_inputs():
    content = make_zip({"10.in": b"10\n", "2.in": b"2\n"})

    assert parse_test_cases(content, require_answers=False) == [
        TestCase(name="2", stdin="2\n", expected_stdout=None),
        TestCase(name="10", stdin="10\n", expected_stdout=None),
    ]


def test_parse_test_cases_without_answers_rejects_answer_files():
    with pytest.raises(ValueError, match="Unexpected test cases entry: 1.ans"):
        parse_test_cases(make_zip({"1.in": b"1", "1.ans": b"1"}), require_answers=False)


def test_write_output_stores_the_checker_output_and_no_missing_answer():
    content = write_output(
        [output("1", expected_stdout=None, checker_output="wrong sum")]
    )

    with zipfile.ZipFile(io.BytesIO(content)) as archive:
        assert archive.namelist() == [
            "1.in",
            "1.out",
            "1.err",
            "1.chk",
            "summary.csv",
        ]
        assert archive.read("1.chk") == b"wrong sum"
