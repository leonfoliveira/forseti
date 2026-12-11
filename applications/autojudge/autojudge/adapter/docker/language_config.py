from autojudge.domain.language import Language


class LanguageConfig:
    def __init__(
        self,
        image: str,
        create_compile_command,
        create_run_command,
        compile_memory_mb: int = 0,
    ):
        """`compile_memory_mb` is the least memory of the sandbox container, for
        compilers that need more memory than the program's limit allows."""

        self.image = image
        self.create_compile_command = create_compile_command
        self.create_run_command = create_run_command
        self.compile_memory_mb = compile_memory_mb


JAVA_21_BINARY = "/usr/lib/jvm/java-21-openjdk-amd64/bin/java"

# kotlinc runs outside Isolate and peaks at ~400 MB with this heap, so the Kotlin
# sandbox container gets at least KOTLIN_COMPILE_MEMORY_MB, whatever the problem's
# memory limit. The program itself stays limited by Isolate's --cg-mem.
KOTLIN_COMPILE_MEMORY_MB = 768
KOTLINC_JVM_OPTIONS = [
    "-J-Xmx384m",
    "-J-XX:+UseSerialGC",
    "-J-XX:TieredStopAtLevel=1",
]


def _jvm_command(memory_limit_mb: int) -> list[str]:
    """The Java 21 command and options that run a program within the memory limit."""

    return [
        JAVA_21_BINARY,
        "-XX:-UseContainerSupport",
        f"-XX:MaxRAM={memory_limit_mb}m",
        "-XX:MaxRAMPercentage=80.0",
        "-XX:+UseSerialGC",
        "-Xss256k",
        "-XX:TieredStopAtLevel=1",
        "-XX:CompressedClassSpaceSize=16m",
        "-XX:MaxMetaspaceSize=64m",
        "-Xshare:off",
    ]


LANGUAGE_CONFIGS = {
    Language.C_17: LanguageConfig(
        image="forseti-sb-c17",
        create_compile_command=lambda code_filename: [
            "gcc",
            "-o",
            "a.out",
            code_filename,
            "-O2",
            "-std=gnu17",
            "-DONLINE_JUDGE",
            "-lm",
        ],
        create_run_command=lambda _, __: ["/box/a.out"],
    ),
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
            *_jvm_command(memory_limit_mb),
            "-cp",
            "/box",
            code_filename.split(".")[0],
        ],
    ),
    Language.KOTLIN_2: LanguageConfig(
        image="forseti-sb-kotlin2",
        create_compile_command=lambda code_filename: [
            "kotlinc",
            *KOTLINC_JVM_OPTIONS,
            code_filename,
            "-include-runtime",
            "-nowarn",
            "-d",
            "a.jar",
        ],
        create_run_command=lambda _, memory_limit_mb: [
            *_jvm_command(memory_limit_mb),
            "-jar",
            "/box/a.jar",
        ],
        compile_memory_mb=KOTLIN_COMPILE_MEMORY_MB,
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
