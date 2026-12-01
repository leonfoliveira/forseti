from __future__ import annotations

import csv
import io
import json
import logging
import os
import tempfile
import time
from typing import List, Optional

from opentelemetry import trace
from opentelemetry.propagate import inject
from pydantic import BaseModel
from uuid_v7.base import uuid7

from autojudge.config.aws_config import s3_client, sqs_client
from autojudge.config.env import env
from autojudge.observability.metrics import (
    sandbox_compile_duration,
    sandbox_run_cpu_time,
    sandbox_run_duration,
    sandbox_run_peak_memory,
    submissions_duration,
    submissions_failed,
    submissions_in_progress,
    submissions_judged,
    submissions_received,
)
from autojudge.sandbox.docker_sandbox_container import DockerSandboxContainer, RunResult
from autojudge.schema.submission_schema import SubmissionSchema

logger = logging.getLogger(__name__)
tracer = trace.get_tracer("forseti.autojudge")


class JudgeResult(BaseModel):
    class Answer:
        ACCEPTED = "ACCEPTED"
        WRONG_ANSWER = "WRONG_ANSWER"
        COMPILATION_ERROR = "COMPILATION_ERROR"
        RUNTIME_ERROR = "RUNTIME_ERROR"
        TIME_LIMIT_EXCEEDED = "TIME_LIMIT_EXCEEDED"
        MEMORY_LIMIT_EXCEEDED = "MEMORY_LIMIT_EXCEEDED"

    class Final(BaseModel):
        answer: str
        total_test_cases: int
        approved_test_cases: int
        max_cpu_time_ms: Optional[int]
        max_clock_time_ms: Optional[int]
        max_peak_memory_kb: Optional[int]
        details_id: Optional[str]

    class Detail(BaseModel):
        exit_code: int
        status: str
        cpu_time_ms: int
        clock_time_ms: int
        peak_memory_kb: int
        stdin: str
        stdout: Optional[str]
        stderr: Optional[str]
        expected_stdout: str
        answer: str


class Judge:
    """Judge handles the process of evaluating code submissions against test cases."""

    S3_ATTACHMENTS_PREFIX = "attachments/"

    def judge(self, submission: SubmissionSchema):
        """Download a submission and its test cases, then publish the result."""

        attributes = {"language": submission.language}
        submissions_received.add(1, attributes)
        submissions_in_progress.add(1, attributes)
        started_at = time.perf_counter()

        with tracer.start_as_current_span(
            "judge_submission",
            attributes={
                "submission.id": submission.submission_id,
                "submission.language": submission.language,
            },
        ) as span:
            try:
                logger.info(
                    f"Judging submission {submission.submission_id} "
                    f"language={submission.language}"
                )

                with tempfile.TemporaryDirectory() as tmp_dir:
                    code_file_path, test_cases = self._download(submission, tmp_dir)
                    result = self._run(submission, code_file_path, test_cases)

                elapsed = time.perf_counter() - started_at
                span.set_attribute("judge.answer", result.answer)
                span.set_attribute("judge.total_test_cases", result.total_test_cases)
                span.set_attribute(
                    "judge.approved_test_cases", result.approved_test_cases
                )
                logger.info(
                    f"Submission {submission.submission_id} judged as "
                    f"{result.answer} in {elapsed:.2f} seconds "
                    f"({result.approved_test_cases}/{result.total_test_cases} "
                    f"test cases)"
                )
                result_attributes = {
                    "language": submission.language,
                    "answer": result.answer,
                }
                submissions_judged.add(1, result_attributes)
                submissions_duration.record(elapsed, result_attributes)

                with tracer.start_as_current_span("publish_result"):
                    self._publish(submission, result)
            except Exception as ex:
                logger.exception(
                    f"Error while judging submission {submission.submission_id}: {ex}"
                )
                span.record_exception(ex)
                span.set_status(trace.Status(trace.StatusCode.ERROR, str(ex)))
                submissions_failed.add(
                    1,
                    {
                        "language": submission.language,
                        "error_type": type(ex).__name__,
                    },
                )
            finally:
                submissions_in_progress.add(-1, attributes)

    def _download(
        self, submission: SubmissionSchema, tmp_dir: str
    ) -> tuple[str, list[tuple[str, str]]]:
        """Download the code and test cases, returning the code path and cases."""

        with tracer.start_as_current_span("download_attachments"):
            code_file_path = f"{tmp_dir}/{submission.code_id}"
            s3_client.download_file(
                Bucket=env.aws.s3.bucket,
                Key=f"{self.S3_ATTACHMENTS_PREFIX}{submission.code_id}",
                Filename=code_file_path,
            )

            test_case_file_path = f"{tmp_dir}/{submission.test_cases_id}"
            s3_client.download_file(
                Bucket=env.aws.s3.bucket,
                Key=f"{self.S3_ATTACHMENTS_PREFIX}{submission.test_cases_id}",
                Filename=test_case_file_path,
            )
            return code_file_path, self._read_test_cases(test_case_file_path)

    def _publish(self, submission: SubmissionSchema, result: JudgeResult.Final):
        """Send the judged result to the result queue."""

        logger.info(f"Publishing result for submission {submission.submission_id}")
        trace_attributes = {}
        inject(trace_attributes)
        sqs_client.send_message(
            QueueUrl=env.aws.sqs.submission_judged_queue,
            MessageBody=json.dumps(
                {
                    "submissionId": submission.submission_id,
                    "answer": result.answer,
                    "totalTestCases": result.total_test_cases,
                    "approvedTestCases": result.approved_test_cases,
                    "maxCpuTimeMs": result.max_cpu_time_ms,
                    "maxClockTimeMs": result.max_clock_time_ms,
                    "maxPeakMemoryKb": result.max_peak_memory_kb,
                    "detailsId": result.details_id,
                }
            ),
            MessageAttributes={
                key: {
                    "DataType": "String",
                    "StringValue": value,
                }
                for key, value in trace_attributes.items()
            },
        )

    def _run(
        self,
        submission: SubmissionSchema,
        code_file_path: str,
        test_cases: list[tuple[str, str]],
    ) -> JudgeResult.Final:
        """Run the submission against its test cases in an isolated container."""

        logger.info(f"Running submission {submission.submission_id} in Docker sandbox")

        container = DockerSandboxContainer(submission, code_file_path)
        try:
            with tracer.start_as_current_span("sandbox_start"):
                container.start()
            compile_started_at = time.perf_counter()
            compile_result = "ok"
            try:
                with tracer.start_as_current_span("sandbox_compile"):
                    container.compile()
            except Exception as ex:
                compile_result = "error"
                logger.info(
                    f"Compilation error for submission {submission.submission_id}: {ex}"
                )
                return JudgeResult.Final(
                    answer=JudgeResult.Answer.COMPILATION_ERROR,
                    total_test_cases=0,
                    approved_test_cases=0,
                    max_cpu_time_ms=None,
                    max_clock_time_ms=None,
                    max_peak_memory_kb=None,
                    details_id=None,
                )
            finally:
                sandbox_compile_duration.record(
                    time.perf_counter() - compile_started_at,
                    {"language": submission.language, "result": compile_result},
                )

            answer = JudgeResult.Answer.ACCEPTED
            details: list[JudgeResult.Detail] = []
            total_test_cases = len(test_cases)
            approved_test_cases = 0
            max_cpu_time_ms = 0
            max_clock_time_ms = 0
            max_peak_memory_kb = 0

            logger.info(
                f"Running {len(test_cases)} test cases "
                f"for submission {submission.submission_id}"
            )
            for idx, (stdin, expected_stdout) in enumerate(test_cases):
                run_started_at = time.perf_counter()
                with tracer.start_as_current_span(
                    "sandbox_run", attributes={"test_case.index": idx}
                ):
                    result = container.run(stdin)
                run_attributes = {
                    "language": submission.language,
                    "status": result.status,
                }
                sandbox_run_duration.record(
                    time.perf_counter() - run_started_at, run_attributes
                )
                sandbox_run_cpu_time.record(result.cpu_time_ms / 1000, run_attributes)
                sandbox_run_peak_memory.record(
                    result.peak_memory_kb * 1024, run_attributes
                )
                answer = self._evaluate(result, expected_stdout)

                details.append(
                    JudgeResult.Detail(
                        test_case_idx=idx,
                        exit_code=result.exit_code,
                        status=result.status,
                        cpu_time_ms=result.cpu_time_ms,
                        clock_time_ms=result.clock_time_ms,
                        peak_memory_kb=result.peak_memory_kb,
                        stdin=stdin,
                        stdout=result.stdout,
                        stderr=result.stderr,
                        expected_stdout=expected_stdout,
                        answer=answer,
                    )
                )

                logger.info(
                    f"Test case {idx} of submission {submission.submission_id} "
                    f"produced answer {answer} (status={result.status}, "
                    f"exit_code={result.exit_code}, cpu_time_ms={result.cpu_time_ms}, "
                    f"clock_time_ms={result.clock_time_ms}, "
                    f"peak_memory_kb={result.peak_memory_kb})"
                )

                max_cpu_time_ms = max(max_cpu_time_ms, result.cpu_time_ms)
                max_clock_time_ms = max(max_clock_time_ms, result.clock_time_ms)
                max_peak_memory_kb = max(max_peak_memory_kb, result.peak_memory_kb)

                if answer != JudgeResult.Answer.ACCEPTED:
                    break
                else:
                    approved_test_cases += 1

            details_id = self._store_details(details) if details else None

            if answer == JudgeResult.Answer.ACCEPTED:
                logger.info(f"All test cases passed for {submission.submission_id}")
                return JudgeResult.Final(
                    answer=JudgeResult.Answer.ACCEPTED,
                    total_test_cases=total_test_cases,
                    approved_test_cases=approved_test_cases,
                    max_cpu_time_ms=max_cpu_time_ms,
                    max_clock_time_ms=max_clock_time_ms,
                    max_peak_memory_kb=max_peak_memory_kb,
                    details_id=details_id,
                )
            else:
                logger.info(
                    f"{approved_test_cases}/{total_test_cases} test cases passed "
                    f"for {submission.submission_id}"
                )
                return JudgeResult.Final(
                    answer=answer,
                    total_test_cases=total_test_cases,
                    approved_test_cases=approved_test_cases,
                    max_cpu_time_ms=max_cpu_time_ms,
                    max_clock_time_ms=max_clock_time_ms,
                    max_peak_memory_kb=max_peak_memory_kb,
                    details_id=details_id,
                )
        finally:
            container.kill()

    def _evaluate(self, result: RunResult, expected_stdout: str) -> JudgeResult.Answer:
        """Evaluate a single run result against the expected output."""

        if result.status == RunResult.Status.OK:
            if result.stdout.strip() == expected_stdout.strip():
                return JudgeResult.Answer.ACCEPTED
            else:
                return JudgeResult.Answer.WRONG_ANSWER
        elif result.status == RunResult.Status.TLE:
            return JudgeResult.Answer.TIME_LIMIT_EXCEEDED
        elif result.status == RunResult.Status.MLE:
            return JudgeResult.Answer.MEMORY_LIMIT_EXCEEDED
        else:
            return JudgeResult.Answer.RUNTIME_ERROR

    def _read_test_cases(self, file_path: os.PathLike) -> list[tuple[str, str]]:
        """Read CSV test cases as (input, expected output) pairs."""

        with open(file_path, newline="") as f:
            return [(row[0], row[1]) for row in csv.reader(f) if len(row) >= 2]

    def _store_details(self, details: List[JudgeResult.Detail]) -> str:
        """Process the details of a run result."""

        bytes_output = io.BytesIO()
        text_wrapper = io.TextIOWrapper(bytes_output, encoding="utf-8", newline="")

        writer = csv.writer(text_wrapper)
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

        text_wrapper.flush()
        bytes_output.seek(0)

        attachment_id = str(uuid7())
        file_key = f"{Judge.S3_ATTACHMENTS_PREFIX}{attachment_id}"

        s3_client.upload_fileobj(
            Fileobj=bytes_output, Bucket=env.aws.s3.bucket, Key=file_key
        )

        logger.info(f"Stored details with attachment ID: {attachment_id}")
        return attachment_id
