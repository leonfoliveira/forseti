package com.forsetijudge.core.api.http.dto.request.submission

import com.forsetijudge.core.domain.entity.Submission
import java.util.UUID

data class ResubmitSubmissionsRequestBodyDTO(
    val memberId: UUID? = null,
    val problemId: UUID? = null,
    val status: Submission.Status? = null,
)
