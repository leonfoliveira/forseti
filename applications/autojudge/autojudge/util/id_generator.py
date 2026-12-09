from uuid_v7.base import uuid7


def generate_id() -> str:
    """Return a new UUIDv7, the ID format shared with core."""

    return str(uuid7())
