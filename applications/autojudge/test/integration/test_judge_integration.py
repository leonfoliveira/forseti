import io
import json
import time
import uuid
import zipfile
from pathlib import Path
from test.integration.conftest import BUCKET, JUDGED_QUEUE

import pytest

from autojudge.domain.answer import Answer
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
        "language": language,
        "codeId": code_id,
        "codeFilename": code_path.name,
        "timeLimitMs": 1000,
        "memoryLimitMb": 256,
        "testCasesId": test_cases_id,
        "checkerType": "TOKENS",
        "floatTolerance": None,
    }

    composition.judge_submission_use_case.execute(SubmissionMessage(**body).to_domain())
    result = receive_judged(sqs, submission_id)

    assert result["submissionId"] == submission_id
    assert result["answer"] == expected
