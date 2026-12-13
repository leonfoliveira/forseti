package com.forsetijudge.core.api.http.dto.request.submission

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.forsetijudge.core.domain.entity.Submission

@JsonIgnoreProperties(ignoreUnknown = true)
data class UpdateAnswerSubmissionRequestBodyDTO(
    val version: Long,
    val answer: Submission.Answer,
)
