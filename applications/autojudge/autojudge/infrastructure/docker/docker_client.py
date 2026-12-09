import docker
from docker import DockerClient


def create_docker_client() -> DockerClient:
    return docker.from_env()
