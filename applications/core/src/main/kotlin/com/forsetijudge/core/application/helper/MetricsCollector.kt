package com.forsetijudge.core.application.helper

import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.util.Metrics
import io.opentelemetry.api.common.Attributes
import org.springframework.stereotype.Component
import java.util.UUID

@Component
class MetricsCollector {
    fun incrementSubmissionsCreated(contestId: UUID) {
        Metrics.submissionsCreated.add(1, Attributes.builder().put("contestId", contestId.toString()).build())
    }

    fun incrementSubmissionsJudged(
        contestId: UUID,
        answer: Submission.Answer,
    ) {
        Metrics.submissionsJudged.add(
            1,
            Attributes
                .builder()
                .put("contestId", contestId.toString())
                .put("answer", answer.name)
                .build(),
        )
    }

    fun incrementSubmissionsFailed(contestId: UUID) {
        Metrics.submissionsFailed.add(1, Attributes.builder().put("contestId", contestId.toString()).build())
    }
}
