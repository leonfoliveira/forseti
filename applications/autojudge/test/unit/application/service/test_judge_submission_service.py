import io
import zipfile
from test.unit import builders
from test.unit.builders import judge_result, run_result
from unittest.mock import MagicMock, patch

import pytest

from autojudge.application.service.judge_submission_service import (
    JudgeSubmissionService,
)
from autojudge.domain.answer import Answer
from autojudge.domain.checker import (
    Checker,
    CheckerError,
    CheckerType,
    CustomChecker,
)
from autojudge.domain.judge_result import JudgeResult
from autojudge.domain.language import Language
from autojudge.domain.run_result import RunStatus
from autojudge.domain.test_case import TestCase
from autojudge.port.output.bucket.attachment_bucket import AttachmentBucket
from autojudge.port.output.queue.submission_judged_queue_producer import (
    SubmissionJudgedQueueProducer,
)
from autojudge.port.output.sandbox.compilation_error import CompilationError
from autojudge.port.output.sandbox.sandbox import Sandbox
from autojudge.port.output.sandbox.sandbox_factory import SandboxFactory

SERVICE_MODULE = "autojudge.application.service.judge_submission_service"


@pytest.fixture
def submission():
    return builders.submission()


@pytest.fixture
def bucket():
    return MagicMock(spec=AttachmentBucket)


@pytest.fixture
def sandbox():
    return MagicMock(spec=Sandbox)


@pytest.fixture
def sandbox_factory(sandbox):
    factory = MagicMock(spec=SandboxFactory)
    factory.create.return_value = sandbox
    return factory


@pytest.fixture
def producer():
    return MagicMock(spec=SubmissionJudgedQueueProducer)


@pytest.fixture
def service(bucket, sandbox_factory, producer):
    return JudgeSubmissionService(bucket, sandbox_factory, producer)


def cases(*pairs):
    return [
        TestCase(name=str(idx), stdin=stdin, expected_stdout=out)
        for idx, (stdin, out) in enumerate(pairs)
    ]


def test_run_accepted(service, submission, sandbox, sandbox_factory):
    sandbox.run.side_effect = [
        run_result(cpu_time_ms=5, clock_time_ms=7, peak_memory_kb=100),
        run_result(cpu_time_ms=3, clock_time_ms=9, peak_memory_kb=50),
    ]

    with patch.object(service, "_store_output", return_value="output-1") as store:
        result = service._run(submission, b"code", cases(("a", "1"), ("b", "1")))

    assert result == JudgeResult(
        answer=Answer.ACCEPTED,
        total_test_cases=2,
        approved_test_cases=2,
        max_cpu_time_ms=5,
        max_clock_time_ms=9,
        max_peak_memory_kb=100,
        output_id="output-1",
    )
    sandbox_factory.create.assert_called_once_with(builders.program(code=b"code"))
    sandbox.start.assert_called_once_with()
    assert [c.args for c in sandbox.run.call_args_list] == [("a",), ("b",)]
    outputs = store.call_args.args[0]
    assert [(o.name, o.stdin, o.expected_stdout, o.answer) for o in outputs] == [
        ("0", "a", "1", Answer.ACCEPTED),
        ("1", "b", "1", Answer.ACCEPTED),
    ]
    assert (outputs[1].cpu_time_ms, outputs[1].clock_time_ms) == (3, 9)
    assert (outputs[1].peak_memory_kb, outputs[1].stdout) == (50, "1\n")
    sandbox.kill.assert_called_once()


def test_run_stops_on_first_failure(service, submission, sandbox):
    sandbox.run.side_effect = [
        run_result(cpu_time_ms=2, clock_time_ms=2, peak_memory_kb=10),
        run_result(stdout="0", cpu_time_ms=8, clock_time_ms=9, peak_memory_kb=20),
    ]

    with patch.object(service, "_store_output", return_value="output-1") as store:
        result = service._run(
            submission, b"code", cases(("a", "1"), ("b", "1"), ("c", "1"))
        )

    assert result == JudgeResult(
        answer=Answer.WRONG_ANSWER,
        total_test_cases=3,
        approved_test_cases=1,
        max_cpu_time_ms=8,
        max_clock_time_ms=9,
        max_peak_memory_kb=20,
        output_id="output-1",
    )
    assert sandbox.run.call_count == 2
    assert [d.answer for d in store.call_args.args[0]] == [
        Answer.ACCEPTED,
        Answer.WRONG_ANSWER,
    ]
    sandbox.kill.assert_called_once()


@pytest.mark.parametrize(
    "checker,expected",
    [
        (Checker(), Answer.WRONG_ANSWER),
        (Checker(type=CheckerType.FLOAT, float_tolerance=1e-6), Answer.ACCEPTED),
    ],
)
def test_run_uses_the_submission_checker(service, sandbox, checker, expected):
    sandbox.run.return_value = run_result(stdout="0.5000001\n")

    with patch.object(service, "_store_output", return_value="output-1"):
        result = service._run(
            builders.submission(checker=checker), b"code", cases(("a", "0.5"))
        )

    assert result.answer == expected


def test_run_without_test_cases_stores_no_output(service, submission):
    with patch.object(service, "_store_output") as store:
        result = service._run(submission, b"code", [])

    assert result.answer == Answer.ACCEPTED
    assert result.output_id is None
    store.assert_not_called()


def test_run_compilation_error(service, submission, sandbox):
    sandbox.compile.side_effect = CompilationError("bad")

    with patch.object(service, "_store_output") as store:
        result = service._run(submission, b"code", cases(("a", "1")))

    assert result == JudgeResult.compilation_error()
    sandbox.run.assert_not_called()
    store.assert_not_called()
    sandbox.kill.assert_called_once()


def test_run_raises_sandbox_errors_during_compilation(service, submission, sandbox):
    # A Docker error is not a compilation error: the submission must be retried
    sandbox.compile.side_effect = RuntimeError("container gone")

    with (
        patch(f"{SERVICE_MODULE}.sandbox_compile_duration") as compile_duration,
        pytest.raises(RuntimeError, match="container gone"),
    ):
        service._run(submission, b"code", cases(("a", "1")))

    sandbox.run.assert_not_called()
    sandbox.kill.assert_called_once()
    assert compile_duration.record.call_args.args[1] == {
        "language": submission.language,
        "result": "failed",
    }


def test_run_kills_sandbox_when_a_run_fails(service, submission, sandbox):
    sandbox.run.side_effect = RuntimeError("sandbox internal error")

    with pytest.raises(RuntimeError):
        service._run(submission, b"code", cases(("a", "1")))

    sandbox.kill.assert_called_once()


def test_execute_downloads_runs_and_publishes(service, submission, bucket, producer):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("0.in", "in")
        archive.writestr("0.ans", "out")
    test_cases_zip = buffer.getvalue()
    bucket.download.side_effect = lambda attachment_id: {
        "code-1": b"code",
        "tc-1": test_cases_zip,
    }[attachment_id]
    final = judge_result()

    with patch.object(service, "_run", return_value=final) as run:
        service.execute(submission)

    assert [c.args for c in bucket.download.call_args_list] == [
        ("code-1",),
        ("tc-1",),
    ]
    assert run.call_args.args == (submission, b"code", cases(("in", "out")), None)
    producer.publish.assert_called_once_with("sub-1", "judging-1", final)


def test_store_output_uploads_zip_attachment(service, bucket):
    output = MagicMock()

    with (
        patch(f"{SERVICE_MODULE}.generate_id", return_value="output-1"),
        patch(f"{SERVICE_MODULE}.write_output", return_value=b"zip") as write,
    ):
        attachment_id = service._store_output([output])

    assert attachment_id == "output-1"
    write.assert_called_once_with([output])
    bucket.upload.assert_called_once_with("output-1", b"zip")


def test_execute_records_failure_metric_and_raises(
    service, submission, bucket, producer
):
    bucket.download.side_effect = RuntimeError("boom")

    with (
        patch(f"{SERVICE_MODULE}.submissions_failed") as failed,
        patch(f"{SERVICE_MODULE}.submissions_in_progress") as in_progress,
    ):
        with pytest.raises(RuntimeError, match="boom"):
            service.execute(submission)

    failed.add.assert_called_once_with(
        1, {"language": submission.language, "error_type": "RuntimeError"}
    )
    assert [c.args[0] for c in in_progress.add.call_args_list] == [1, -1]
    producer.publish.assert_not_called()


def test_execute_raises_publish_errors_so_the_submission_fails(
    service, submission, producer
):
    producer.publish.side_effect = RuntimeError("sqs down")

    with (
        patch.object(service, "_download", return_value=(b"code", [], None)),
        patch.object(service, "_run", return_value=judge_result()),
        patch(f"{SERVICE_MODULE}.submissions_failed") as failed,
    ):
        with pytest.raises(RuntimeError, match="sqs down"):
            service.execute(submission)

    failed.add.assert_called_once_with(
        1, {"language": submission.language, "error_type": "RuntimeError"}
    )


def test_execute_records_answer_metrics(service, submission):
    final = judge_result(answer=Answer.WRONG_ANSWER, total_test_cases=2)

    with (
        patch.object(service, "_download", return_value=(b"code", [], None)),
        patch.object(service, "_run", return_value=final),
        patch(f"{SERVICE_MODULE}.submissions_judged") as judged,
        patch(f"{SERVICE_MODULE}.submissions_duration") as duration,
    ):
        service.execute(submission)

    expected = {"language": submission.language, "answer": Answer.WRONG_ANSWER}
    judged.add.assert_called_once_with(1, expected)
    assert duration.record.call_args.args[1] == expected


def test_run_records_sandbox_metrics(service, submission, sandbox):
    sandbox.run.return_value = run_result()

    with (
        patch(f"{SERVICE_MODULE}.sandbox_run_duration") as run_duration,
        patch(f"{SERVICE_MODULE}.sandbox_compile_duration") as compile_duration,
        patch.object(service, "_store_output", return_value="d"),
    ):
        service._run(submission, b"code", cases(("a", "1")))

    attributes = {"language": submission.language, "status": RunStatus.OK}
    assert run_duration.record.call_args.args[1] == attributes
    assert compile_duration.record.call_args.args[1] == {
        "language": submission.language,
        "result": "ok",
    }


CUSTOM = Checker(
    type=CheckerType.CUSTOM,
    custom=CustomChecker(
        code_id="checker-1", filename="Checker.java", language=Language.JAVA_21
    ),
)


@pytest.fixture
def custom_submission():
    return builders.submission(checker=CUSTOM)


@pytest.fixture
def checker_sandbox():
    return MagicMock(spec=Sandbox)


@pytest.fixture
def custom_factory(sandbox_factory, sandbox, checker_sandbox):
    sandbox_factory.create.side_effect = [sandbox, checker_sandbox]
    return sandbox_factory


def input_cases(*stdins):
    return [
        TestCase(name=str(idx), stdin=stdin, expected_stdout=None)
        for idx, stdin in enumerate(stdins)
    ]


def test_run_custom_checker_judges_each_ok_run(
    service, custom_submission, sandbox, checker_sandbox, custom_factory
):
    calls = MagicMock()
    calls.attach_mock(sandbox.run, "submission")
    calls.attach_mock(checker_sandbox.run, "checker")
    sandbox.run.side_effect = [run_result(stdout="3\n"), run_result(stdout="9\n")]
    checker_sandbox.run.side_effect = [
        run_result(status=RunStatus.RE, exit_code=42, stdout="ok"),
        run_result(status=RunStatus.RE, exit_code=43, stdout=None, stderr="expected 7"),
    ]

    with patch.object(service, "_store_output", return_value="output-1") as store:
        result = service._run(
            custom_submission, b"code", input_cases("1 2", "3 4", "5 6"), b"chk"
        )

    assert result.answer == Answer.WRONG_ANSWER
    assert result.approved_test_cases == 1
    assert custom_factory.create.call_args_list[1].args == (
        builders.program(
            name="checker of submission sub-1",
            language=Language.JAVA_21,
            filename="Checker.java",
            code=b"chk",
            time_limit_ms=10_000,
            memory_limit_mb=1024,
        ),
    )
    checker_sandbox.start.assert_called_once_with()
    checker_sandbox.compile.assert_called_once_with()
    # The two sandboxes never run at the same time: each check follows its run
    assert [c[0] for c in calls.mock_calls] == [
        "submission",
        "checker",
        "submission",
        "checker",
    ]
    assert checker_sandbox.run.call_args_list[0].kwargs == {
        "args": ("input", "output"),
        "files": {"input": b"1 2", "output": b"3\n"},
    }
    outputs = store.call_args.args[0]
    assert [(o.expected_stdout, o.checker_output) for o in outputs] == [
        (None, "ok"),
        (None, "expected 7"),
    ]
    sandbox.kill.assert_called_once()
    checker_sandbox.kill.assert_called_once()


def test_run_custom_checker_is_not_run_for_failed_runs(
    service, custom_submission, sandbox, checker_sandbox, custom_factory
):
    sandbox.run.return_value = run_result(status=RunStatus.TLE)

    with patch.object(service, "_store_output", return_value="output-1"):
        result = service._run(custom_submission, b"code", input_cases("1"), b"chk")

    assert result.answer == Answer.TIME_LIMIT_EXCEEDED
    checker_sandbox.run.assert_not_called()


def test_run_custom_checker_is_not_created_on_compilation_error(
    service, custom_submission, sandbox, custom_factory
):
    sandbox.compile.side_effect = CompilationError("bad")

    result = service._run(custom_submission, b"code", input_cases("1"), b"chk")

    assert result == JudgeResult.compilation_error()
    assert custom_factory.create.call_count == 1


@pytest.mark.parametrize(
    "checker_result",
    [
        run_result(status=RunStatus.OK, exit_code=0),
        run_result(status=RunStatus.RE, exit_code=1, stderr="Traceback"),
        run_result(status=RunStatus.TLE, exit_code=42),
        run_result(status=RunStatus.MLE, exit_code=0),
    ],
)
def test_run_custom_checker_misbehaving_raises(
    service, custom_submission, sandbox, checker_sandbox, custom_factory, checker_result
):
    sandbox.run.return_value = run_result()
    checker_sandbox.run.return_value = checker_result

    with pytest.raises(CheckerError):
        service._run(custom_submission, b"code", input_cases("1"), b"chk")

    sandbox.kill.assert_called_once()
    checker_sandbox.kill.assert_called_once()


def test_run_custom_checker_not_compiling_raises(
    service, custom_submission, sandbox, checker_sandbox, custom_factory
):
    checker_sandbox.compile.side_effect = Exception("checker.cpp: error")

    with pytest.raises(CheckerError, match="does not compile"):
        service._run(custom_submission, b"code", input_cases("1"), b"chk")

    sandbox.run.assert_not_called()
    checker_sandbox.kill.assert_called_once()


def test_run_kills_the_checker_when_killing_the_submission_fails(
    service, custom_submission, sandbox, checker_sandbox, custom_factory
):
    sandbox.kill.side_effect = RuntimeError("gone")

    with pytest.raises(RuntimeError):
        service._run(custom_submission, b"code", [], b"chk")

    checker_sandbox.kill.assert_called_once()


def test_execute_downloads_the_custom_checker(service, custom_submission, bucket):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("0.in", "in")
    bucket.download.side_effect = lambda attachment_id: {
        "code-1": b"code",
        "tc-1": buffer.getvalue(),
        "checker-1": b"chk",
    }[attachment_id]

    with patch.object(service, "_run", return_value=judge_result()) as run:
        service.execute(custom_submission)

    assert run.call_args.args == (
        custom_submission,
        b"code",
        input_cases("in"),
        b"chk",
    )


def test_execute_raises_checker_errors_so_the_submission_fails(
    service, custom_submission, producer
):
    with (
        patch.object(service, "_download", return_value=(b"code", [], b"chk")),
        patch.object(service, "_run", side_effect=CheckerError("exit 1")),
        patch(f"{SERVICE_MODULE}.submissions_failed") as failed,
    ):
        with pytest.raises(CheckerError):
            service.execute(custom_submission)

    failed.add.assert_called_once_with(
        1, {"language": custom_submission.language, "error_type": "CheckerError"}
    )
    producer.publish.assert_not_called()
