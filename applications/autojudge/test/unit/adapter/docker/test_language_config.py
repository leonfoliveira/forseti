from autojudge.adapter.docker.language_config import LANGUAGE_CONFIGS
from autojudge.domain.language import Language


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


def test_c_commands():
    config = LANGUAGE_CONFIGS[Language.C_17]

    compile_command = config.create_compile_command("main.c")
    assert compile_command[:4] == ["gcc", "-o", "a.out", "main.c"]
    assert "-std=gnu17" in compile_command
    assert "-lm" in compile_command
    assert config.create_run_command("main.c", 256) == ["/box/a.out"]


def test_java_commands():
    config = LANGUAGE_CONFIGS[Language.JAVA_21]

    assert config.create_compile_command("Main.java") == ["javac", "Main.java"]
    run_command = config.create_run_command("Main.java", 256)
    assert run_command[-1] == "Main"
    assert "-XX:MaxRAM=256m" in run_command


def test_kotlin_commands():
    config = LANGUAGE_CONFIGS[Language.KOTLIN_2]

    compile_command = config.create_compile_command("main.kt")
    assert compile_command[0] == "kotlinc"
    assert "main.kt" in compile_command
    assert compile_command[-2:] == ["-d", "a.jar"]
    run_command = config.create_run_command("main.kt", 256)
    assert run_command[-2:] == ["-jar", "/box/a.jar"]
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
