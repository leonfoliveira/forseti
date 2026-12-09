from unittest.mock import patch

import pytest

from autojudge.api.http import health_controller


@pytest.fixture
def client(composition):
    with patch.object(health_controller, "composition", composition):
        yield health_controller.app.test_client()


def test_health_check_against_aws(client):
    response = client.get("/health")

    assert response.status_code == 200
    assert response.get_json() == {"status": "healthy"}
