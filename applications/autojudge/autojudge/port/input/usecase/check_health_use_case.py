from abc import ABC, abstractmethod


class CheckHealthUseCase(ABC):
    """Check whether the services the autojudge depends on are reachable."""

    @abstractmethod
    def execute(self) -> bool:
        """Return whether every dependency is healthy."""
