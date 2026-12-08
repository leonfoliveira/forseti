import json
import time
import uuid
from pathlib import Path

import pytest

from autojudge.judge import Judge, JudgeResult
from autojudge.sandbox.language_config import SubmissionLanguage
from autojudge.schema.submission_schema import SubmissionSchema
from test.integration.conftest import BUCKET, JUDGED_QUEUE

pytestmark = pytest.mark.usefixtures("patch_aws")

CODE_DIR = Path(__file__).parent / "code"
TEST_CASES = "1,2\n2,4\n"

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


@pytest.mark.parametrize("language,code_path,expected", 
    [
        # C++ 17
        (SubmissionLanguage.CPP_17, CODE_DIR / "cpp17" / "accepted.cpp", JudgeResult.Answer.ACCEPTED),
        (SubmissionLanguage.CPP_17, CODE_DIR / "cpp17" / "compilation_error.cpp", JudgeResult.Answer.COMPILATION_ERROR),
        (SubmissionLanguage.CPP_17, CODE_DIR / "cpp17" / "memory_limit_exceeded.cpp", JudgeResult.Answer.MEMORY_LIMIT_EXCEEDED),
        (SubmissionLanguage.CPP_17, CODE_DIR / "cpp17" / "runtime_error.cpp", JudgeResult.Answer.RUNTIME_ERROR),
        (SubmissionLanguage.CPP_17, CODE_DIR / "cpp17" / "time_limit_exceeded.cpp", JudgeResult.Answer.TIME_LIMIT_EXCEEDED),
        (SubmissionLanguage.CPP_17, CODE_DIR / "cpp17" / "wrong_answer.cpp", JudgeResult.Answer.WRONG_ANSWER),
        # Python 3.12
        (SubmissionLanguage.PYTHON_312, CODE_DIR / "python312" / "accepted.py", JudgeResult.Answer.ACCEPTED),
        (SubmissionLanguage.PYTHON_312, CODE_DIR / "python312" / "memory_limit_exceeded.py", JudgeResult.Answer.MEMORY_LIMIT_EXCEEDED),
        (SubmissionLanguage.PYTHON_312, CODE_DIR / "python312" / "runtime_error.py", JudgeResult.Answer.RUNTIME_ERROR),
        (SubmissionLanguage.PYTHON_312, CODE_DIR / "python312" / "time_limit_exceeded.py", JudgeResult.Answer.TIME_LIMIT_EXCEEDED),
        (SubmissionLanguage.PYTHON_312, CODE_DIR / "python312" / "wrong_answer.py", JudgeResult.Answer.WRONG_ANSWER),
        # Java 21
        (SubmissionLanguage.JAVA_21, CODE_DIR / "java21" / "Accepted.java", JudgeResult.Answer.ACCEPTED),
        (SubmissionLanguage.JAVA_21, CODE_DIR / "java21" / "CompilationError.java", JudgeResult.Answer.COMPILATION_ERROR),
        (SubmissionLanguage.JAVA_21, CODE_DIR / "java21" / "MemoryLimitExceeded.java", JudgeResult.Answer.MEMORY_LIMIT_EXCEEDED),
        (SubmissionLanguage.JAVA_21, CODE_DIR / "java21" / "RuntimeError.java", JudgeResult.Answer.RUNTIME_ERROR),
        (SubmissionLanguage.JAVA_21, CODE_DIR / "java21" / "TimeLimitExceeded.java", JudgeResult.Answer.TIME_LIMIT_EXCEEDED),
        (SubmissionLanguage.JAVA_21, CODE_DIR / "java21" / "WrongAnswer.java", JudgeResult.Answer.WRONG_ANSWER),
        # Node 22
        (SubmissionLanguage.NODE_22, CODE_DIR / "node22" / "accepted.js", JudgeResult.Answer.ACCEPTED),
        (SubmissionLanguage.NODE_22, CODE_DIR / "node22" / "memory_limit_exceeded.js", JudgeResult.Answer.MEMORY_LIMIT_EXCEEDED),
        (SubmissionLanguage.NODE_22, CODE_DIR / "node22" / "runtime_error.js", JudgeResult.Answer.RUNTIME_ERROR),
        (SubmissionLanguage.NODE_22, CODE_DIR / "node22" / "time_limit_exceeded.js", JudgeResult.Answer.TIME_LIMIT_EXCEEDED),
        (SubmissionLanguage.NODE_22, CODE_DIR / "node22" / "wrong_answer.js", JudgeResult.Answer.WRONG_ANSWER),
    ]
)
def test_judge_publishes_expected_answer(
    s3, sqs, require_sandbox_image, language, code_path, expected
):
    require_sandbox_image(language)

    test_cases_id = str(uuid.uuid4())
    s3.put_object(
        Bucket=BUCKET,
        Key=f"attachments/{test_cases_id}",
        Body=TEST_CASES,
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
    }

    Judge().judge(SubmissionSchema(**body))
    result = receive_judged(sqs, submission_id)

    assert result["submissionId"] == submission_id
    assert result["answer"] == expected
