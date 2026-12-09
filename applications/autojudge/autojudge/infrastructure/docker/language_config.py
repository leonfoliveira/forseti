from autojudge.domain.language import Language


class LanguageConfig:
    def __init__(
        self,
        image: str,
        create_compile_command,
        create_run_command,
    ):
        self.image = image
        self.create_compile_command = create_compile_command
        self.create_run_command = create_run_command


LANGUAGE_CONFIGS = {
    Language.CPP_17: LanguageConfig(
        image="forseti-sb-cpp17",
        create_compile_command=lambda code_filename: [
            "g++",
            "-o",
            "a.out",
            code_filename,
            "-O2",
            "-std=c++17",
            "-DONLINE_JUDGE",
        ],
        create_run_command=lambda _, __: ["/box/a.out"],
    ),
    Language.JAVA_21: LanguageConfig(
        image="forseti-sb-java21",
        create_compile_command=lambda code_filename: ["javac", code_filename],
        create_run_command=lambda code_filename, memory_limit_mb: [
            "/usr/lib/jvm/java-21-openjdk-amd64/bin/java",
            "-XX:-UseContainerSupport",
            f"-XX:MaxRAM={memory_limit_mb}m",
            "-XX:MaxRAMPercentage=80.0",
            "-XX:+UseSerialGC",
            "-Xss256k",
            "-XX:TieredStopAtLevel=1",
            "-XX:CompressedClassSpaceSize=16m",
            "-XX:MaxMetaspaceSize=64m",
            "-Xshare:off",
            "-cp",
            "/box",
            code_filename.split(".")[0],
        ],
    ),
    Language.PYTHON_312: LanguageConfig(
        image="forseti-sb-python312",
        create_compile_command=lambda _: None,
        create_run_command=lambda code_filename, _: [
            "/usr/bin/python3",
            f"/box/{code_filename}",
        ],
    ),
    Language.NODE_22: LanguageConfig(
        image="forseti-sb-node22",
        create_compile_command=lambda _: None,
        create_run_command=lambda code_filename, memory_limit_mb: [
            "/usr/bin/node",
            f"--max-old-space-size={memory_limit_mb * 4 // 5}",
            f"/box/{code_filename}",
        ],
    ),
}
