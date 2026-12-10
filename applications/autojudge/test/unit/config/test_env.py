from autojudge.config.env import Env, from_env


def test_env_reads_environment_variables(monkeypatch):
    monkeypatch.setenv("DEBUG", "true")
    monkeypatch.setenv("AWS_ENDPOINT_URL", "http://localhost:4566")
    monkeypatch.setenv("ECS_AGENT_URI", "http://agent")

    env = from_env(Env)()

    assert env.debug is True
    assert env.server.port == 8082
    assert env.aws.endpoint_url == "http://localhost:4566"
    assert env.aws.s3.bucket == "test-bucket"
    assert env.aws.sqs.submission_queue == "test-submission-queue"
    assert env.aws.credentials.access_key == "test"
    assert env.ecs_agent_uri == "http://agent"


def test_ecs_agent_uri_is_optional():
    assert from_env(Env, _env_file=None)().ecs_agent_uri is None
