from autojudge.domain.language import Language
from autojudge.infrastructure.docker.language_config import LANGUAGE_CONFIGS


def test_language_configs_cover_all_languages():
    assert set(LANGUAGE_CONFIGS) == set(Language)


def test_cpp_commands():
    config = LANGUAGE_CONFIGS[Language.CPP_17]

    assert config.create_compile_command("main.cpp")[:4] == [
        "g++",
        "-o",
        "a.out",
        "main.cpp",
    ]
    assert config.create_run_command("main.cpp", 256) == ["/box/a.out"]


def test_java_commands():
    config = LANGUAGE_CONFIGS[Language.JAVA_21]

    assert config.create_compile_command("Main.java") == ["javac", "Main.java"]
    run_command = config.create_run_command("Main.java", 256)
    assert run_command[-1] == "Main"
    assert "-XX:MaxRAM=256m" in run_command


def test_interpreted_languages_have_no_compile_step():
    for language, run_command in [
        (Language.PYTHON_312, ["/usr/bin/python3", "/box/main"]),
        (
            Language.NODE_22,
            ["/usr/bin/node", "--max-old-space-size=204", "/box/main"],
        ),
    ]:
        config = LANGUAGE_CONFIGS[language]
        assert config.create_compile_command("main") is None
        assert config.create_run_command("main", 256) == run_command
