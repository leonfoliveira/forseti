import io
import json
import time
import uuid
import zipfile
from pathlib import Path
from test.integration.conftest import BUCKET, JUDGED_QUEUE

import pytest

from autojudge.domain.answer import Answer
from autojudge.domain.checker import CheckerError
from autojudge.domain.language import Language
from autojudge.worker.submission_message import SubmissionMessage

CODE_DIR = Path(__file__).parent / "code"


def build_test_cases_zip() -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, stdin, answer in [("1", "1\n", "2\n"), ("2", "2\n", "4\n")]:
            archive.writestr(f"{name}.in", stdin)
            archive.writestr(f"{name}.ans", answer)
    return buffer.getvalue()


def queue_url(sqs, name):
    return sqs.get_queue_url(QueueName=name)["QueueUrl"]


def receive_judged(sqs, submission_id, timeout_seconds=30):
    """Return the judged message of submission_id, consuming it from the queue.

    The judged queue is shared by every test, so messages of other submissions
    are skipped (and deleted) instead of being mistaken for this one.
    """
    url = queue_url(sqs, JUDGED_QUEUE)
    deadline = time.monotonic() + timeout_seconds
    seen = []
    while time.monotonic() < deadline:
        response = sqs.receive_message(
            QueueUrl=url, WaitTimeSeconds=2, MaxNumberOfMessages=10
        )
        for message in response.get("Messages", []):
            sqs.delete_message(QueueUrl=url, ReceiptHandle=message["ReceiptHandle"])
            body = json.loads(message["Body"])
            if body.get("submissionId") == submission_id:
                return body
            seen.append(body.get("submissionId"))
    pytest.fail(
        f"No judged message for submission {submission_id} within "
        f"{timeout_seconds}s; other submissions seen: {seen}"
    )


@pytest.mark.parametrize(
    "language,code_path,expected",
    [
        # C 17
        (
            Language.C_17,
            CODE_DIR / "c17" / "accepted.c",
            Answer.ACCEPTED,
        ),
        (
            Language.C_17,
            CODE_DIR / "c17" / "compilation_error.c",
            Answer.COMPILATION_ERROR,
        ),
        (
            Language.C_17,
            CODE_DIR / "c17" / "memory_limit_exceeded.c",
            Answer.MEMORY_LIMIT_EXCEEDED,
        ),
        (
            Language.C_17,
            CODE_DIR / "c17" / "runtime_error.c",
            Answer.RUNTIME_ERROR,
        ),
        (
            Language.C_17,
            CODE_DIR / "c17" / "time_limit_exceeded.c",
            Answer.TIME_LIMIT_EXCEEDED,
        ),
        (
            Language.C_17,
            CODE_DIR / "c17" / "wrong_answer.c",
            Answer.WRONG_ANSWER,
        ),
        # C++ 17
        (Language.CPP_17, CODE_DIR / "cpp17" / "accepted.cpp", Answer.ACCEPTED),
        (
            Language.CPP_17,
            CODE_DIR / "cpp17" / "compilation_error.cpp",
            Answer.COMPILATION_ERROR,
        ),
        (
            Language.CPP_17,
            CODE_DIR / "cpp17" / "memory_limit_exceeded.cpp",
            Answer.MEMORY_LIMIT_EXCEEDED,
        ),
        (
            Language.CPP_17,
            CODE_DIR / "cpp17" / "runtime_error.cpp",
            Answer.RUNTIME_ERROR,
        ),
        (
            Language.CPP_17,
            CODE_DIR / "cpp17" / "time_limit_exceeded.cpp",
            Answer.TIME_LIMIT_EXCEEDED,
        ),
        (Language.CPP_17, CODE_DIR / "cpp17" / "wrong_answer.cpp", Answer.WRONG_ANSWER),
        # Python 3.12
        (Language.PYTHON_312, CODE_DIR / "python312" / "accepted.py", Answer.ACCEPTED),
        (
            Language.PYTHON_312,
            CODE_DIR / "python312" / "memory_limit_exceeded.py",
            Answer.MEMORY_LIMIT_EXCEEDED,
        ),
        (
            Language.PYTHON_312,
            CODE_DIR / "python312" / "runtime_error.py",
            Answer.RUNTIME_ERROR,
        ),
        (
            Language.PYTHON_312,
            CODE_DIR / "python312" / "time_limit_exceeded.py",
            Answer.TIME_LIMIT_EXCEEDED,
        ),
        (
            Language.PYTHON_312,
            CODE_DIR / "python312" / "wrong_answer.py",
            Answer.WRONG_ANSWER,
        ),
        # Java 21
        (Language.JAVA_21, CODE_DIR / "java21" / "Accepted.java", Answer.ACCEPTED),
        (
            Language.JAVA_21,
            CODE_DIR / "java21" / "CompilationError.java",
            Answer.COMPILATION_ERROR,
        ),
        (
            Language.JAVA_21,
            CODE_DIR / "java21" / "MemoryLimitExceeded.java",
            Answer.MEMORY_LIMIT_EXCEEDED,
        ),
        (
            Language.JAVA_21,
            CODE_DIR / "java21" / "RuntimeError.java",
            Answer.RUNTIME_ERROR,
        ),
        (
            Language.JAVA_21,
            CODE_DIR / "java21" / "TimeLimitExceeded.java",
            Answer.TIME_LIMIT_EXCEEDED,
        ),
        (
            Language.JAVA_21,
            CODE_DIR / "java21" / "WrongAnswer.java",
            Answer.WRONG_ANSWER,
        ),
        # Kotlin 2
        (
            Language.KOTLIN_2,
            CODE_DIR / "kotlin2" / "accepted.kt",
            Answer.ACCEPTED,
        ),
        (
            Language.KOTLIN_2,
            CODE_DIR / "kotlin2" / "compilation_error.kt",
            Answer.COMPILATION_ERROR,
        ),
        (
            Language.KOTLIN_2,
            CODE_DIR / "kotlin2" / "memory_limit_exceeded.kt",
            Answer.MEMORY_LIMIT_EXCEEDED,
        ),
        (
            Language.KOTLIN_2,
            CODE_DIR / "kotlin2" / "runtime_error.kt",
            Answer.RUNTIME_ERROR,
        ),
        (
            Language.KOTLIN_2,
            CODE_DIR / "kotlin2" / "time_limit_exceeded.kt",
            Answer.TIME_LIMIT_EXCEEDED,
        ),
        (
            Language.KOTLIN_2,
            CODE_DIR / "kotlin2" / "wrong_answer.kt",
            Answer.WRONG_ANSWER,
        ),
        # Node 22
        (Language.NODE_22, CODE_DIR / "node22" / "accepted.js", Answer.ACCEPTED),
        (
            Language.NODE_22,
            CODE_DIR / "node22" / "memory_limit_exceeded.js",
            Answer.MEMORY_LIMIT_EXCEEDED,
        ),
        (
            Language.NODE_22,
            CODE_DIR / "node22" / "runtime_error.js",
            Answer.RUNTIME_ERROR,
        ),
        (
            Language.NODE_22,
            CODE_DIR / "node22" / "time_limit_exceeded.js",
            Answer.TIME_LIMIT_EXCEEDED,
        ),
        (
            Language.NODE_22,
            CODE_DIR / "node22" / "wrong_answer.js",
            Answer.WRONG_ANSWER,
        ),
    ],
)
def test_judge_publishes_expected_answer(
    s3, sqs, composition, require_sandbox_image, language, code_path, expected
):
    require_sandbox_image(language)

    test_cases_id = str(uuid.uuid4())
    s3.put_object(
        Bucket=BUCKET,
        Key=f"attachments/{test_cases_id}",
        Body=build_test_cases_zip(),
    )

    submission_id = str(uuid.uuid4())
    code_id = str(uuid.uuid4())
    s3.put_object(
        Bucket=BUCKET,
        Key=f"attachments/{code_id}",
        Body=code_path.read_bytes(),
    )

    body = {
        "submissionId": submission_id,
        "judgingId": str(uuid.uuid4()),
        "language": language,
        "codeId": code_id,
        "codeFilename": code_path.name,
        "timeLimitMs": 1000,
        "memoryLimitMb": 256,
        "testCasesId": test_cases_id,
        "checkerType": "TOKENS",
        "floatTolerance": None,
        "checkerId": None,
        "checkerFilename": None,
        "checkerLanguage": None,
    }

    composition.judge_submission_use_case.execute(SubmissionMessage(**body).to_domain())
    result = receive_judged(sqs, submission_id)

    assert result["submissionId"] == submission_id
    assert result["judgingId"] == body["judgingId"]
    assert result["answer"] == expected


def build_input_only_test_cases_zip() -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("1.in", "1\n")
        archive.writestr("2.in", "2\n")
    return buffer.getvalue()


def judge_with_custom_checker(
    s3, composition, code_path, checker_language, checker_path
):
    """Judge a Python submission with a CUSTOM checker; return its id."""

    ids = {name: str(uuid.uuid4()) for name in ("tc", "code", "checker")}
    for name, body in [
        ("tc", build_input_only_test_cases_zip()),
        ("code", code_path.read_bytes()),
        ("checker", checker_path.read_bytes()),
    ]:
        s3.put_object(Bucket=BUCKET, Key=f"attachments/{ids[name]}", Body=body)

    submission_id = str(uuid.uuid4())
    body = {
        "submissionId": submission_id,
        "judgingId": str(uuid.uuid4()),
        "language": Language.PYTHON_312,
        "codeId": ids["code"],
        "codeFilename": code_path.name,
        "timeLimitMs": 1000,
        "memoryLimitMb": 256,
        "testCasesId": ids["tc"],
        "checkerType": "CUSTOM",
        "floatTolerance": None,
        "checkerId": ids["checker"],
        "checkerFilename": checker_path.name,
        "checkerLanguage": checker_language,
    }
    composition.judge_submission_use_case.execute(SubmissionMessage(**body).to_domain())
    return submission_id


@pytest.mark.parametrize(
    "checker_language,checker_path",
    [
        (Language.C_17, CODE_DIR / "c17" / "checker.c"),
        (Language.CPP_17, CODE_DIR / "cpp17" / "checker.cpp"),
        (Language.JAVA_21, CODE_DIR / "java21" / "Checker.java"),
        (Language.KOTLIN_2, CODE_DIR / "kotlin2" / "checker.kt"),
        (Language.PYTHON_312, CODE_DIR / "python312" / "checker.py"),
        (Language.NODE_22, CODE_DIR / "node22" / "checker.js"),
    ],
)
@pytest.mark.parametrize(
    "code_name,expected",
    [("accepted.py", Answer.ACCEPTED), ("wrong_answer.py", Answer.WRONG_ANSWER)],
)
def test_judge_with_custom_checker(
    s3,
    sqs,
    composition,
    require_sandbox_image,
    checker_language,
    checker_path,
    code_name,
    expected,
):
    require_sandbox_image(Language.PYTHON_312)
    require_sandbox_image(checker_language)

    submission_id = judge_with_custom_checker(
        s3,
        composition,
        CODE_DIR / "python312" / code_name,
        checker_language,
        checker_path,
    )
    result = receive_judged(sqs, submission_id)

    assert result["answer"] == expected
    assert result["totalTestCases"] == 2


@pytest.mark.parametrize(
    "checker_language,checker_path",
    [
        (Language.PYTHON_312, CODE_DIR / "python312" / "crashing_checker.py"),
        (Language.CPP_17, CODE_DIR / "cpp17" / "compilation_error.cpp"),
    ],
)
def test_judge_fails_when_the_custom_checker_misbehaves(
    s3, composition, require_sandbox_image, checker_language, checker_path
):
    require_sandbox_image(Language.PYTHON_312)
    require_sandbox_image(checker_language)

    with pytest.raises(CheckerError):
        judge_with_custom_checker(
            s3,
            composition,
            CODE_DIR / "python312" / "accepted.py",
            checker_language,
            checker_path,
        )
