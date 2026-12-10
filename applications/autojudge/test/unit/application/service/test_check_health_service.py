from unittest.mock import MagicMock

from autojudge.application.service.check_health_service import CheckHealthService
from autojudge.port.output.health.health_indicator import HealthIndicator


def indicator(error=None):
    mock = MagicMock(spec=HealthIndicator)
    mock.check.side_effect = error
    return mock


def test_healthy_when_every_indicator_passes():
    indicators = [indicator(), indicator()]

    assert CheckHealthService(list[HealthIndicator](indicators)).execute() is True
    for mock in indicators:
        mock.check.assert_called_once_with()


def test_unhealthy_when_an_indicator_fails(caplog):
    service = CheckHealthService([indicator(), indicator(RuntimeError("down"))])

    assert service.execute() is False
    assert "Health check failed: down" in caplog.text
