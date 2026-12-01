package com.forsetijudge.core.util

import io.opentelemetry.api.GlobalOpenTelemetry
import io.opentelemetry.api.metrics.DoubleHistogram
import io.opentelemetry.api.metrics.LongCounter
import io.opentelemetry.api.metrics.LongUpDownCounter
import io.opentelemetry.api.metrics.Meter

@SkipCoverage
object Metrics {
    // Resolved on each access so the instruments follow the current global OpenTelemetry instance.
    private val meter: Meter
        get() = GlobalOpenTelemetry.get().getMeter("com.forsetijudge")

    val submissionsCreated: LongCounter
        get() =
            meter
                .counterBuilder("core.submissions.created")
                .setDescription("Number of submissions created")
                .build()

    val submissionsJudged: LongCounter
        get() =
            meter
                .counterBuilder("core.submissions.judged")
                .setDescription("Number of submissions judged")
                .build()

    val submissionsFailed: LongCounter
        get() =
            meter
                .counterBuilder("core.submissions.failed")
                .setDescription("Number of submissions failed")
                .build()

    val sqsMessagesProduced: LongCounter
        get() =
            meter
                .counterBuilder("core.sqs.messages.produced")
                .setDescription("Number of messages sent to SQS queues")
                .build()

    val sqsMessagesProcessed: LongCounter
        get() =
            meter
                .counterBuilder("core.sqs.messages.processed")
                .setDescription("Number of messages consumed from SQS queues, by result")
                .build()

    val sqsMessagesDuration: DoubleHistogram
        get() =
            meter
                .histogramBuilder("core.sqs.messages.duration")
                .setDescription("Duration of SQS message handling")
                .setUnit("s")
                .build()

    val sseConnections: LongUpDownCounter
        get() =
            meter
                .upDownCounterBuilder("core.sse.connections")
                .setDescription("Number of open SSE connections")
                .build()
}
