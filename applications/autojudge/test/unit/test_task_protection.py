import json
from unittest.mock import MagicMock, patch

import pytest

from autojudge.task_protection import TaskProtection


def response(body=b'{"protection": {}}'):
    mock = MagicMock()
    mock.__enter__.return_value.read.return_value = body
    return mock


@pytest.fixture
def urlopen():
    with patch("autojudge.task_protection.urllib.request.urlopen") as mock:
        mock.return_value = response()
        yield mock


def sent(urlopen):
    return [
        (call.args[0].full_url, call.args[0].method, json.loads(call.args[0].data))
        for call in urlopen.call_args_list
    ]


def test_protect_without_agent_uri_does_nothing(urlopen):
    protection = TaskProtection(agent_uri="")

    with protection.protect():
        pass

    urlopen.assert_not_called()


def test_protect_enables_and_disables_protection(urlopen):
    protection = TaskProtection(agent_uri="http://agent", expires_in_minutes=30)

    with protection.protect():
        assert sent(urlopen) == [
            (
                "http://agent/task-protection/v1/state",
                "PUT",
                {"ProtectionEnabled": True, "ExpiresInMinutes": 30},
            )
        ]

    assert sent(urlopen)[-1] == (
        "http://agent/task-protection/v1/state",
        "PUT",
        {"ProtectionEnabled": False},
    )


def test_protect_keeps_protection_while_another_submission_is_judged(urlopen):
    protection = TaskProtection(agent_uri="http://agent")

    with protection.protect():
        with protection.protect():
            pass
        assert [body["ProtectionEnabled"] for _, _, body in sent(urlopen)] == [
            True,
            True,
        ]

    assert [body["ProtectionEnabled"] for _, _, body in sent(urlopen)] == [
        True,
        True,
        False,
    ]


def test_protect_disables_protection_when_judging_fails(urlopen):
    protection = TaskProtection(agent_uri="http://agent")

    with pytest.raises(RuntimeError):
        with protection.protect():
            raise RuntimeError("boom")

    assert sent(urlopen)[-1][2] == {"ProtectionEnabled": False}


def test_protect_logs_agent_failures_and_continues(urlopen, caplog):
    urlopen.return_value = response(b'{"failure": {"Reason": "denied"}}')
    protection = TaskProtection(agent_uri="http://agent")
    judged = []

    with protection.protect():
        judged.append(1)

    assert judged == [1]
    assert "Failed to set task scale-in protection to True" in caplog.text


def test_protect_logs_unreachable_agent_and_continues(urlopen, caplog):
    urlopen.side_effect = OSError("unreachable")
    protection = TaskProtection(agent_uri="http://agent")

    with protection.protect():
        pass

    assert "Failed to set task scale-in protection to False" in caplog.text


def test_agent_uri_defaults_to_environment(monkeypatch):
    monkeypatch.setenv("ECS_AGENT_URI", "http://from-env")

    assert TaskProtection().agent_uri == "http://from-env"
