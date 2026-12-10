import logging
import time

from opentelemetry import trace

from autojudge.application.helper.test_case_zip import parse_test_cases, write_output
from autojudge.domain.answer import Answer
from autojudge.domain.judge_result import JudgeResult, TestCaseOutput
from autojudge.domain.judging import evaluate
from autojudge.domain.submission import Submission
from autojudge.domain.test_case import TestCase
from autojudge.port.input.usecase.judge_submission_use_case import (
    JudgeSubmissionUseCase,
)
from autojudge.port.output.bucket.attachment_bucket import AttachmentBucket
from autojudge.port.output.queue.submission_judged_queue_producer import (
    SubmissionJudgedQueueProducer,
)
from autojudge.port.output.sandbox.sandbox_factory import SandboxFactory
from autojudge.util.id_generator import generate_id
from autojudge.util.metrics import (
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

logger = logging.getLogger(__name__)
tracer = trace.get_tracer("forseti.autojudge")


class JudgeSubmissionService(JudgeSubmissionUseCase):
    """Evaluates code submissions against their test cases."""

    def __init__(
        self,
        attachment_bucket: AttachmentBucket,
        sandbox_factory: SandboxFactory,
        submission_judged_queue_producer: SubmissionJudgedQueueProducer,
    ):
        self.attachment_bucket = attachment_bucket
        self.sandbox_factory = sandbox_factory
        self.submission_judged_queue_producer = submission_judged_queue_producer

    def execute(self, submission: Submission) -> None:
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

                code, test_cases = self._download(submission)
                result = self._run(submission, code, test_cases)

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
                    logger.info(
                        f"Publishing result for submission {submission.submission_id}"
                    )
                    self.submission_judged_queue_producer.publish(
                        submission.submission_id, result
                    )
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

    def _download(self, submission: Submission) -> tuple[bytes, list[TestCase]]:
        """Download the code and the test cases of the submission."""

        with tracer.start_as_current_span("download_attachments"):
            code = self.attachment_bucket.download(submission.code_id)
            test_cases = self.attachment_bucket.download(submission.test_cases_id)
            return code, parse_test_cases(test_cases)

    def _run(
        self,
        submission: Submission,
        code: bytes,
        test_cases: list[TestCase],
    ) -> JudgeResult:
        """Run the submission against its test cases in an isolated sandbox.

        Test cases run in order and judging stops at the first one not accepted.
        """

        logger.info(f"Running submission {submission.submission_id} in sandbox")

        sandbox = self.sandbox_factory.create(submission, code)
        try:
            with tracer.start_as_current_span("sandbox_start"):
                sandbox.start()
            compile_started_at = time.perf_counter()
            compile_result = "ok"
            try:
                with tracer.start_as_current_span("sandbox_compile"):
                    sandbox.compile()
            except Exception as ex:
                compile_result = "error"
                logger.info(
                    f"Compilation error for submission {submission.submission_id}: {ex}"
                )
                return JudgeResult.compilation_error()
            finally:
                sandbox_compile_duration.record(
                    time.perf_counter() - compile_started_at,
                    {"language": submission.language, "result": compile_result},
                )

            answer = Answer.ACCEPTED
            outputs: list[TestCaseOutput] = []
            total_test_cases = len(test_cases)
            approved_test_cases = 0
            max_cpu_time_ms = 0
            max_clock_time_ms = 0
            max_peak_memory_kb = 0

            logger.info(
                f"Running {len(test_cases)} test cases "
                f"for submission {submission.submission_id}"
            )
            for idx, test_case in enumerate(test_cases):
                run_started_at = time.perf_counter()
                with tracer.start_as_current_span(
                    "sandbox_run",
                    attributes={
                        "test_case.index": idx,
                        "test_case.name": test_case.name,
                    },
                ):
                    result = sandbox.run(test_case.stdin)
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
                answer = evaluate(result, test_case.expected_stdout, submission.checker)

                outputs.append(
                    TestCaseOutput(
                        name=test_case.name,
                        exit_code=result.exit_code,
                        status=result.status,
                        cpu_time_ms=result.cpu_time_ms,
                        clock_time_ms=result.clock_time_ms,
                        peak_memory_kb=result.peak_memory_kb,
                        stdin=test_case.stdin,
                        stdout=result.stdout,
                        stderr=result.stderr,
                        expected_stdout=test_case.expected_stdout,
                        answer=answer,
                    )
                )

                logger.info(
                    f"Test case {idx} ({test_case.name}) "
                    f"of submission {submission.submission_id} "
                    f"produced answer {answer} (status={result.status}, "
                    f"exit_code={result.exit_code}, cpu_time_ms={result.cpu_time_ms}, "
                    f"clock_time_ms={result.clock_time_ms}, "
                    f"peak_memory_kb={result.peak_memory_kb})"
                )

                max_cpu_time_ms = max(max_cpu_time_ms, result.cpu_time_ms)
                max_clock_time_ms = max(max_clock_time_ms, result.clock_time_ms)
                max_peak_memory_kb = max(max_peak_memory_kb, result.peak_memory_kb)

                if answer != Answer.ACCEPTED:
                    break
                approved_test_cases += 1

            output_id = self._store_output(outputs) if outputs else None

            logger.info(
                f"{approved_test_cases}/{total_test_cases} test cases passed "
                f"for {submission.submission_id}"
            )
            return JudgeResult(
                answer=answer,
                total_test_cases=total_test_cases,
                approved_test_cases=approved_test_cases,
                max_cpu_time_ms=max_cpu_time_ms,
                max_clock_time_ms=max_clock_time_ms,
                max_peak_memory_kb=max_peak_memory_kb,
                output_id=output_id,
            )
        finally:
            sandbox.kill()

    def _store_output(self, outputs: list[TestCaseOutput]) -> str:
        """Store the output of the runs as an attachment and return its ID."""

        attachment_id = generate_id()
        self.attachment_bucket.upload(attachment_id, write_output(outputs))
        logger.info(f"Stored output with attachment ID: {attachment_id}")
        return attachment_id
