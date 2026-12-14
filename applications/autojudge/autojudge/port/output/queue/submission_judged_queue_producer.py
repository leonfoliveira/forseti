from abc import ABC, abstractmethod

from autojudge.domain.judge_result import JudgeResult


class SubmissionJudgedQueueProducer(ABC):
    """Sends judged submissions back to core."""

    @abstractmethod
    def publish(self, submission_id: str, judging_id: str, result: JudgeResult) -> None:
        """Publish the verdict of a judging attempt of a submission."""
