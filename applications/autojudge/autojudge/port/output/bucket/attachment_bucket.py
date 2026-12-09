from abc import ABC, abstractmethod


class AttachmentBucket(ABC):
    """Storage of the attachments shared with core."""

    @abstractmethod
    def download(self, attachment_id: str) -> bytes:
        """Return the content of an attachment."""

    @abstractmethod
    def upload(self, attachment_id: str, content: bytes) -> None:
        """Store the content as an attachment."""
