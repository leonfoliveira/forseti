package com.forsetijudge.core.port.output.queue

import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import java.util.UUID

interface SubmissionQueueProducer {
    /**
     * Produces a message to be sent to the submission queue.
     *
     * @param message The message to be sent to the submission queue.
     */
    fun produce(message: Message)

    /**
     * Produces many messages to the submission queue, in as few requests as possible.
     *
     * @param messages The messages to be sent to the submission queue.
     */
    fun produceAll(messages: List<Message>)

    /**
     * Represents a message to be sent to the submission queue.
     *
     * @param contestId The ID of the contest to which the submission belongs.
     * @param submissionId The ID of the submission.
     * @param judgingId The ID of the judging attempt, echoed by the autojudge in its result.
     * @param language The programming language used for the submission.
     * @param codeId The ID of the code attachment.
     * @param codeFilename The filename of the code attachment.
     * @param timeLimitMs The time limit for the submission in milliseconds.
     * @param memoryLimitMb The memory limit for the submission in megabytes.
     * @param testCasesId The ID of the test cases attachment.
     * @param checkerType How the output of each run is compared with the expected output.
     * @param floatTolerance The tolerance of the FLOAT checker; null for the other checkers.
     * @param checkerId The ID of the CUSTOM checker's source code attachment; null for the other checkers.
     * @param checkerFilename The filename of the CUSTOM checker's source code attachment; null for the other checkers.
     * @param checkerLanguage The language of the CUSTOM checker; null for the other checkers.
     */
    data class Message(
        val contestId: UUID,
        val submissionId: UUID,
        val judgingId: UUID,
        val language: Submission.Language,
        val codeId: UUID,
        val codeFilename: String,
        val timeLimitMs: Int,
        val memoryLimitMb: Int,
        val testCasesId: UUID,
        val checkerType: Problem.CheckerType,
        val floatTolerance: Double?,
        val checkerId: UUID?,
        val checkerFilename: String?,
        val checkerLanguage: Submission.Language?,
    )
}
