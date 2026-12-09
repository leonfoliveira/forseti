from abc import ABC, abstractmethod


class HealthIndicator(ABC):
    """A dependency whose availability is part of the autojudge's health."""

    @abstractmethod
    def check(self) -> None:
        """Raise when the dependency is unavailable."""
