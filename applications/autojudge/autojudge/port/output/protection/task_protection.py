from abc import ABC, abstractmethod
from contextlib import AbstractContextManager


class TaskProtection(ABC):
    """Keeps the running task from being stopped while it judges submissions."""

    @abstractmethod
    def protect(self) -> AbstractContextManager[None]:
        """Protect the task while the returned context is open."""
