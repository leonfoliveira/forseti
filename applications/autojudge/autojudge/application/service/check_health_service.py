import logging

from autojudge.port.input.usecase.check_health_use_case import CheckHealthUseCase
from autojudge.port.output.health.health_indicator import HealthIndicator

logger = logging.getLogger(__name__)


class CheckHealthService(CheckHealthUseCase):
    def __init__(self, health_indicators: list[HealthIndicator]):
        self.health_indicators = health_indicators

    def execute(self) -> bool:
        try:
            for health_indicator in self.health_indicators:
                health_indicator.check()
            return True
        except Exception as e:
            logger.error(f"Health check failed: {e}")
            return False
