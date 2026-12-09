from pydantic import BaseModel, Field

from autojudge.domain.language import Language
from autojudge.domain.submission import Submission


class SubmissionMessage(BaseModel):
    """The submission message sent by core (contracts/sqs/submission.schema.json)."""

    submission_id: str = Field(alias="submissionId")
    """The unique identifier for the submission."""

    language: Language = Field(alias="language")
    """The programming language of the submission."""

    code_id: str = Field(alias="codeId")
    """The unique identifier for the code attachment to be run."""

    code_filename: str = Field(alias="codeFilename")
    """The filename of the code attachment to be run."""

    time_limit_ms: int = Field(alias="timeLimitMs")
    """The time limit for the problem in milliseconds."""

    memory_limit_mb: int = Field(alias="memoryLimitMb")
    """The memory limit for the problem in megabytes."""

    test_cases_id: str = Field(alias="testCasesId")
    """
    The unique identifiers for the test cases attachment associated with the problem.
    """

    def to_domain(self) -> Submission:
        return Submission(
            submission_id=self.submission_id,
            language=self.language,
            code_id=self.code_id,
            code_filename=self.code_filename,
            time_limit_ms=self.time_limit_ms,
            memory_limit_mb=self.memory_limit_mb,
            test_cases_id=self.test_cases_id,
        )
