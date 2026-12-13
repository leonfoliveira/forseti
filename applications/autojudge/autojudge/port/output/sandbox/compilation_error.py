class CompilationError(Exception):
    """The compiler ran and rejected the code, or exceeded its limits.

    Only this error means the submission does not compile; any other error from
    `Sandbox.compile` is a failure of the sandbox itself.
    """
