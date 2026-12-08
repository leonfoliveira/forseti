import json
import uuid
from unittest.mock import patch

import pytest

import autojudge.judge as judge_module
from autojudge.judge import Judge, JudgeResult
from autojudge.sandbox.language_config import SubmissionLanguage
from autojudge.sandbox.models import RunResult
from autojudge.schema.submission_schema import SubmissionSchema

Answer = JudgeResult.Answer


@pytest.fixture
def submission():
    return SubmissionSchema(
        submissionId="sub-1",
        language=SubmissionLanguage.PYTHON_312,
        codeId="code-1",
        codeFilename="main.py",
        timeLimitMs=1000,
        memoryLimitMb=128,
        testCasesId="tc-1",
    )


def run_result(
    status=RunResult.Status.OK,
    stdout="1\n",
    cpu_time_ms=1,
    clock_time_ms=1,
    peak_memory_kb=1,
):
    return RunResult(
        exit_code=0,
        status=status,
        cpu_time_ms=cpu_time_ms,
        clock_time_ms=clock_time_ms,
        peak_memory_kb=peak_memory_kb,
        stdout=stdout,
        stderr=None,
    )


@pytest.mark.parametrize(
    "result,expected",
    [
        (run_result(stdout=" 1 \n"), Answer.ACCEPTED),
        (run_result(stdout="2"), Answer.WRONG_ANSWER),
        (run_result(RunResult.Status.TLE), Answer.TIME_LIMIT_EXCEEDED),
        (run_result(RunResult.Status.MLE), Answer.MEMORY_LIMIT_EXCEEDED),
        (run_result(RunResult.Status.RE), Answer.RUNTIME_ERROR),
    ],
)
def test_evaluate(result, expected):
    assert Judge()._evaluate(result, "1") == expected


def test_read_test_cases_skips_short_rows(tmp_path):
    path = tmp_path / "cases.csv"
    path.write_text('1 2,3\n"a\nb",c\nonlycolumn\n\n')

    assert Judge()._read_test_cases(path) == [("1 2", "3"), ("a\nb", "c")]


@pytest.fixture
def container():
    with patch("autojudge.judge.DockerSandboxContainer") as cls:
        yield cls.return_value


def test_run_accepted(submission, container):
    container.run.side_effect = [
        run_result(cpu_time_ms=5, clock_time_ms=7, peak_memory_kb=100),
        run_result(cpu_time_ms=3, clock_time_ms=9, peak_memory_kb=50),
    ]

    with patch.object(Judge, "_store_details", return_value="details-1") as store:
        result = Judge()._run(submission, "code", [("a", "1"), ("b", "1")])

    assert result == JudgeResult.Final(
        answer=Answer.ACCEPTED,
        total_test_cases=2,
        approved_test_cases=2,
        max_cpu_time_ms=5,
        max_clock_time_ms=9,
        max_peak_memory_kb=100,
        details_id="details-1",
    )
    judge_module.DockerSandboxContainer.assert_called_once_with(submission, "code")
    assert [c.args for c in container.run.call_args_list] == [("a",), ("b",)]
    details = store.call_args.args[0]
    assert [(d.stdin, d.expected_stdout, d.answer) for d in details] == [
        ("a", "1", Answer.ACCEPTED),
        ("b", "1", Answer.ACCEPTED),
    ]
    assert (details[1].cpu_time_ms, details[1].clock_time_ms) == (3, 9)
    assert (details[1].peak_memory_kb, details[1].stdout) == (50, "1\n")
    container.kill.assert_called_once()


def test_run_stops_on_first_failure(submission, container):
    container.run.side_effect = [
        run_result(cpu_time_ms=2, clock_time_ms=2, peak_memory_kb=10),
        run_result(stdout="0", cpu_time_ms=8, clock_time_ms=9, peak_memory_kb=20),
    ]

    with patch.object(Judge, "_store_details", return_value="details-1") as store:
        result = Judge()._run(submission, "code", [("a", "1"), ("b", "1"), ("c", "1")])

    assert result == JudgeResult.Final(
        answer=Answer.WRONG_ANSWER,
        total_test_cases=3,
        approved_test_cases=1,
        max_cpu_time_ms=8,
        max_clock_time_ms=9,
        max_peak_memory_kb=20,
        details_id="details-1",
    )
    assert container.run.call_count == 2
    assert [d.answer for d in store.call_args.args[0]] == [
        Answer.ACCEPTED,
        Answer.WRONG_ANSWER,
    ]
    container.kill.assert_called_once()


def test_run_without_test_cases_stores_no_details(submission, container):
    with patch.object(Judge, "_store_details") as store:
        result = Judge()._run(submission, "code", [])

    assert result.answer == Answer.ACCEPTED
    assert result.details_id is None
    store.assert_not_called()


def test_run_compilation_error(submission, container):
    container.compile.side_effect = Exception("bad")

    with patch.object(Judge, "_store_details") as store:
        result = Judge()._run(submission, "code", [("a", "1")])

    assert result == JudgeResult.Final(
        answer=Answer.COMPILATION_ERROR,
        total_test_cases=0,
        approved_test_cases=0,
        max_cpu_time_ms=None,
        max_clock_time_ms=None,
        max_peak_memory_kb=None,
        details_id=None,
    )
    container.run.assert_not_called()
    store.assert_not_called()
    container.kill.assert_called_once()


def test_judge_downloads_runs_and_publishes(submission):
    judge = Judge()

    def download(Bucket, Key, Filename):
        with open(Filename, "w") as f:
            f.write("in,out\n" if Key.endswith("tc-1") else "code")

    with (
        patch("autojudge.judge.s3_client") as s3,
        patch("autojudge.judge.sqs_client") as sqs,
        patch.object(
            judge,
            "_run",
            return_value=JudgeResult.Final(
                answer=Answer.ACCEPTED,
                total_test_cases=1,
                approved_test_cases=1,
                max_cpu_time_ms=1,
                max_clock_time_ms=1,
                max_peak_memory_kb=1,
                details_id=None,
            ),
        ) as run,
    ):
        s3.download_file.side_effect = download
        judge.judge(submission)

    assert [c.kwargs["Key"] for c in s3.download_file.call_args_list] == [
        "attachments/code-1",
        "attachments/tc-1",
    ]
    assert {c.kwargs["Bucket"] for c in s3.download_file.call_args_list} == {
        "test-bucket"
    }
    code_file = s3.download_file.call_args_list[0].kwargs["Filename"]
    assert run.call_args.args == (submission, code_file, [("in", "out")])
    sent = sqs.send_message.call_args.kwargs
    assert sent["QueueUrl"] == "test-submission-judged-queue"
    body = json.loads(sent["MessageBody"])
    assert json.loads(sent["MessageBody"]) == {
        "submissionId": "sub-1",
        "answer": Answer.ACCEPTED,
        "totalTestCases": 1,
        "approvedTestCases": 1,
        "maxCpuTimeMs": 1,
        "maxClockTimeMs": 1,
        "maxPeakMemoryKb": 1,
        "detailsId": None,
    }


def test_publish_propagates_trace_context(submission):
    traceparent = "00-11111111111111111111111111111111-2222222222222222-01"
    result = JudgeResult.Final(
        answer=Answer.ACCEPTED,
        total_test_cases=1,
        approved_test_cases=1,
        max_cpu_time_ms=1,
        max_clock_time_ms=1,
        max_peak_memory_kb=1,
        details_id=None,
    )

    with (
        patch("autojudge.judge.sqs_client") as sqs,
        patch(
            "autojudge.judge.inject",
            side_effect=lambda carrier: carrier.update(traceparent=traceparent),
        ),
    ):
        Judge()._publish(submission, result)

    assert sqs.send_message.call_args.kwargs["MessageAttributes"] == {
        "traceparent": {"DataType": "String", "StringValue": traceparent}
    }


def test_store_details_uploads_csv_to_attachments():
    detail = JudgeResult.Detail(
        exit_code=1,
        status="RE",
        cpu_time_ms=1,
        clock_time_ms=2,
        peak_memory_kb=3,
        stdin="1 2\n",
        stdout=None,
        stderr="boom",
        expected_stdout="3",
        answer=Answer.RUNTIME_ERROR,
    )
    uploaded = {}

    def upload(Fileobj, Bucket, Key):
        uploaded.update(content=Fileobj.read().decode(), bucket=Bucket, key=Key)

    with patch("autojudge.judge.s3_client") as s3:
        s3.upload_fileobj.side_effect = upload
        attachment_id = Judge()._store_details([detail, detail])

    assert uploaded["bucket"] == "test-bucket"
    assert uploaded["key"] == f"attachments/{uuid.UUID(attachment_id)}"
    row = ',"1 2\n",,boom,3,RUNTIME_ERROR\r\n'
    assert uploaded["content"] == "0" + row + "1" + row


def test_judge_records_failure_metric(submission):
    with (
        patch("autojudge.judge.s3_client") as s3,
        patch("autojudge.judge.submissions_failed") as failed,
        patch("autojudge.judge.submissions_in_progress") as in_progress,
    ):
        s3.download_file.side_effect = RuntimeError("boom")
        Judge().judge(submission)

    failed.add.assert_called_once_with(
        1, {"language": submission.language, "error_type": "RuntimeError"}
    )
    assert [c.args[0] for c in in_progress.add.call_args_list] == [1, -1]


def test_judge_records_answer_metrics(submission):
    judge = Judge()
    final = JudgeResult.Final(
        answer=Answer.WRONG_ANSWER,
        total_test_cases=2,
        approved_test_cases=1,
        max_cpu_time_ms=1,
        max_clock_time_ms=1,
        max_peak_memory_kb=1,
        details_id=None,
    )

    with (
        patch.object(Judge, "_download", return_value=("code", [])),
        patch.object(judge, "_run", return_value=final),
        patch.object(judge, "_publish"),
        patch("autojudge.judge.submissions_judged") as judged,
        patch("autojudge.judge.submissions_duration") as duration,
    ):
        judge.judge(submission)

    expected = {"language": submission.language, "answer": Answer.WRONG_ANSWER}
    judged.add.assert_called_once_with(1, expected)
    assert duration.record.call_args.args[1] == expected


def test_run_records_sandbox_metrics(submission, container):
    container.run.return_value = run_result()

    with (
        patch("autojudge.judge.sandbox_run_duration") as run_duration,
        patch("autojudge.judge.sandbox_compile_duration") as compile_duration,
        patch.object(Judge, "_store_details", return_value="d"),
    ):
        Judge()._run(submission, "code", [("a", "1")])

    attributes = {"language": submission.language, "status": RunResult.Status.OK}
    assert run_duration.record.call_args.args[1] == attributes
    assert compile_duration.record.call_args.args[1] == {
        "language": submission.language,
        "result": "ok",
    }
