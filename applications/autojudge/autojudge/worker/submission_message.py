from pydantic import BaseModel, Field, model_validator

from autojudge.domain.checker import Checker, CheckerType, CustomChecker
from autojudge.domain.language import Language
from autojudge.domain.submission import Submission


class SubmissionMessage(BaseModel):
    """The submission message sent by core (contracts/sqs/submission.schema.json)."""

    submission_id: str = Field(alias="submissionId")
    """The unique identifier for the submission."""

    judging_id: str = Field(alias="judgingId")
    """The judging attempt, echoed in the judged message."""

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

    checker_type: CheckerType = Field(alias="checkerType")
    """How the output of each run is compared with the expected output."""

    float_tolerance: float | None = Field(alias="floatTolerance")
    """The tolerance of the FLOAT checker; null for the other checkers."""

    checker_id: str | None = Field(alias="checkerId")
    """The attachment with the CUSTOM checker's code; null for the other checkers."""

    checker_filename: str | None = Field(alias="checkerFilename")
    """The filename of the CUSTOM checker's code; null for the other checkers."""

    checker_language: Language | None = Field(alias="checkerLanguage")
    """The language of the CUSTOM checker; null for the other checkers."""

    @model_validator(mode="after")
    def _validate_checker(self) -> "SubmissionMessage":
        self._checker()
        return self

    def _checker(self) -> Checker:
        custom = None
        if (
            self.checker_id is not None
            or self.checker_filename is not None
            or self.checker_language is not None
        ):
            if (
                self.checker_id is None
                or self.checker_filename is None
                or self.checker_language is None
            ):
                raise ValueError(
                    "checkerId, checkerFilename and checkerLanguage go together"
                )
            custom = CustomChecker(
                code_id=self.checker_id,
                filename=self.checker_filename,
                language=self.checker_language,
            )
        return Checker(
            type=self.checker_type,
            float_tolerance=self.float_tolerance,
            custom=custom,
        )

    def to_domain(self) -> Submission:
        return Submission(
            submission_id=self.submission_id,
            judging_id=self.judging_id,
            language=self.language,
            code_id=self.code_id,
            code_filename=self.code_filename,
            time_limit_ms=self.time_limit_ms,
            memory_limit_mb=self.memory_limit_mb,
            test_cases_id=self.test_cases_id,
            checker=self._checker(),
        )
