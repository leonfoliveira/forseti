from opentelemetry import metrics

meter = metrics.get_meter("forseti.autojudge")

_DURATION_BUCKETS_S = [0.1, 0.5, 1, 2, 5, 10, 30, 60, 120, 300]
_SANDBOX_BUCKETS_S = [0.01, 0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30]

submissions_received = meter.create_counter(
    "submissions.received",
    description="Number of submissions received",
)

submissions_in_progress = meter.create_up_down_counter(
    "submissions.in_progress",
    description="Number of submissions being judged",
)

submissions_queue_duration = meter.create_histogram(
    "submissions.queue.duration",
    unit="s",
    description="Time a submission message waited in the queue before being received",
    explicit_bucket_boundaries_advisory=_DURATION_BUCKETS_S,
)

submissions_duration = meter.create_histogram(
    "submissions.duration",
    unit="s",
    description="Duration of submissions processing",
    explicit_bucket_boundaries_advisory=_DURATION_BUCKETS_S,
)

submissions_judged = meter.create_counter(
    "submissions.judged",
    description="Number of submissions judged",
)

submissions_failed = meter.create_counter(
    "submissions.failed",
    description="Number of submissions failed",
)

messages_failed = meter.create_counter(
    "worker.messages.failed",
    description="Number of queue messages that could not be processed",
)

sandbox_compile_duration = meter.create_histogram(
    "sandbox.compile.duration",
    unit="s",
    description="Duration of the sandbox compilation step",
    explicit_bucket_boundaries_advisory=_SANDBOX_BUCKETS_S,
)

sandbox_run_duration = meter.create_histogram(
    "sandbox.run.duration",
    unit="s",
    description="Duration of a sandbox test case run, including container overhead",
    explicit_bucket_boundaries_advisory=_SANDBOX_BUCKETS_S,
)

sandbox_run_cpu_time = meter.create_histogram(
    "sandbox.run.cpu_time",
    unit="s",
    description="CPU time reported by the sandbox for a test case run",
    explicit_bucket_boundaries_advisory=_SANDBOX_BUCKETS_S,
)

sandbox_run_peak_memory = meter.create_histogram(
    "sandbox.run.peak_memory",
    unit="By",
    description="Peak memory reported by the sandbox for a test case run",
    explicit_bucket_boundaries_advisory=[
        2**20 * mb for mb in (1, 4, 16, 32, 64, 128, 256, 512, 1024)
    ],
)
