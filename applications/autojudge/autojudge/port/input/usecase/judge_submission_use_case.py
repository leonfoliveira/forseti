from abc import ABC, abstractmethod

from autojudge.domain.submission import Submission


class JudgeSubmissionUseCase(ABC):
    """Judge a submission and publish its verdict."""

    @abstractmethod
    def execute(self, submission: Submission) -> None:
        """Judge the submission. Failures are reported, never raised."""
