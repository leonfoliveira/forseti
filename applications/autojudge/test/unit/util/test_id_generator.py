import uuid

from autojudge.util.id_generator import generate_id


def test_generates_distinct_uuid_v7_ids():
    first, second = generate_id(), generate_id()

    assert uuid.UUID(first).version == 7
    assert first != second
