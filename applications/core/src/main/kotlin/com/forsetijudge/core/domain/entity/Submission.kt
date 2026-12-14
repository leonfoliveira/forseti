package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.util.IdGenerator
import jakarta.persistence.CascadeType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToOne
import jakarta.persistence.Table
import org.hibernate.annotations.SQLRestriction
import org.hibernate.envers.Audited
import java.time.OffsetDateTime
import java.util.UUID

@Entity
@Table(name = "submission")
@Audited
@SQLRestriction("deleted_at IS NULL")
class Submission(
    id: UUID = IdGenerator.getUUID(),
    createdAt: OffsetDateTime = OffsetDateTime.now(),
    updatedAt: OffsetDateTime = OffsetDateTime.now(),
    deletedAt: OffsetDateTime? = null,
    version: Long = 1L,
    /**
     * The contest this submission belongs to. It is the problem's contest, stored to filter without joining problem.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    @Audited(withModifiedFlag = false)
    val contest: Contest,
    /**
     * The member who made this submission.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    @Audited(withModifiedFlag = false)
    val member: Member,
    /**
     * The problem to which this submission belongs.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    @Audited(withModifiedFlag = false)
    val problem: Problem,
    /**
     * The programming language used for this submission.
     */
    @Column("language", nullable = false)
    @Enumerated(EnumType.STRING)
    @Audited(withModifiedFlag = false)
    val language: Language,
    /**
     * The status of the submission, indicating whether it is being judged, has failed, or has been judged.
     */
    @Column("status", nullable = false)
    @Enumerated(EnumType.STRING)
    var status: Status,
    /**
     * The answer to the submission. It will be null if the submission has not been judged yet.
     */
    @Column("answer")
    @Enumerated(EnumType.STRING)
    var answer: Answer? = null,
    /**
     * The autojudge verdict waiting for a judge to confirm it, when the contest's autojudge mode makes it a
     * recommendation. The submission stays JUDGING until a judge sets the answer.
     */
    @Column("recommended_answer")
    @Enumerated(EnumType.STRING)
    var recommendedAnswer: Answer? = null,
    /**
     * The code submitted by the member for the problem.
     */
    @OneToOne(fetch = FetchType.LAZY, cascade = [CascadeType.ALL])
    @JoinColumn(name = "code_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val code: Attachment,
    /**
     * Identifies the current judging attempt. It changes whenever the submission is sent to be judged again, and the
     * autojudge echoes it in its result or failure, so results of earlier attempts are ignored.
     */
    @Column("judging_id", nullable = false)
    var judgingId: UUID = IdGenerator.getUUID(),
) : BaseEntity(id, createdAt, updatedAt, deletedAt, version) {
    /**
     * Sends the submission back to judging as a new attempt: the answer and recommendation are cleared and the
     * attempt gets a new [judgingId].
     */
    fun startJudging() {
        status = Status.JUDGING
        answer = null
        recommendedAnswer = null
        judgingId = IdGenerator.getUUID()
    }

    enum class Language {
        /** C 17 */
        C_17,

        /** C++ 17 */
        CPP_17,

        /** Java 21 */
        JAVA_21,

        /** Kotlin 2 */
        KOTLIN_2,

        /** Python 3.12 */
        PYTHON_312,

        /** Node.js 22 */
        NODE_22,
    }

    enum class Status {
        /**
         * The submission is currently being judged.
         */
        JUDGING,

        /**
         * The submission has failed to be judged by the auto jury.
         */
        FAILED,

        /**
         * The submission has been judged and the result is available.
         */
        JUDGED,
    }

    enum class Answer {
        /**
         * The submission has been accepted, meaning it passed all tests and requirements.
         */
        ACCEPTED,

        /**
         * The submission has been judged but did not pass, indicating it failed to meet the problem requirements.
         */
        WRONG_ANSWER,

        /**
         * The submission code has failed to be compiled. This only applies to languages that require compilation.
         */
        COMPILATION_ERROR,

        /**
         * The submission has encountered a runtime error during execution.
         */
        RUNTIME_ERROR,

        /**
         * The submission has exceeded the time limit set for the problem.
         */
        TIME_LIMIT_EXCEEDED,

        /**
         * The submission has exceeded the memory limit set for the problem.
         */
        MEMORY_LIMIT_EXCEEDED,
    }
}
