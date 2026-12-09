from unittest.mock import MagicMock, patch

import pytest

from autojudge.api.http import health_controller


@pytest.fixture
def use_case():
    use_case = MagicMock()
    with patch.object(health_controller, "composition") as composition:
        composition.check_health_use_case = use_case
        yield use_case


@pytest.fixture
def client():
    return health_controller.app.test_client()


def test_health_ok(client, use_case):
    use_case.execute.return_value = True

    response = client.get("/health")

    assert response.status_code == 200
    assert response.get_json() == {"status": "healthy"}


def test_health_unhealthy(client, use_case):
    use_case.execute.return_value = False

    response = client.get("/health")

    assert response.status_code == 503
    assert response.get_json() == {"status": "unhealthy"}


def test_start_flask_app_serves_on_configured_port():
    with patch.object(health_controller.app, "run") as run:
        health_controller.start_flask_app()

    run.assert_called_once_with(
        host="0.0.0.0", port=8082, debug=False, use_reloader=False
    )
