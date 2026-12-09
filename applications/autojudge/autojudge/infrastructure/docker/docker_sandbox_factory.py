from docker import DockerClient

from autojudge.domain.submission import Submission
from autojudge.infrastructure.docker.docker_sandbox import DockerSandbox
from autojudge.port.output.sandbox.sandbox import Sandbox
from autojudge.port.output.sandbox.sandbox_factory import SandboxFactory


class DockerSandboxFactory(SandboxFactory):
    def __init__(self, docker_client: DockerClient, version: str):
        """Create sandboxes from the sandbox images tagged with version."""

        self.docker_client = docker_client
        self.version = version

    def create(self, submission: Submission, code: bytes) -> Sandbox:
        return DockerSandbox(self.docker_client, submission, code, self.version)
