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
@Table(name = "problem")
@Audited(withModifiedFlag = true)
@SQLRestriction("deleted_at IS NULL")
class Problem(
    id: UUID = IdGenerator.getUUID(),
    createdAt: OffsetDateTime = OffsetDateTime.now(),
    updatedAt: OffsetDateTime = OffsetDateTime.now(),
    deletedAt: OffsetDateTime? = null,
    version: Long = 1L,
    /**
     * The contest to which this problem belongs.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contest_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val contest: Contest,
    /**
     * A letter identifier for the problem, typically used in contests tables.
     */
    @Column(nullable = false)
    var letter: Char,
    /**
     * A hexadecimal color code representing the problem's color.
     */
    @Column(nullable = false)
    var color: String,
    /**
     * The title of the problem, which is displayed to participants.
     */
    @Column(nullable = false)
    var title: String,
    /**
     * Description of the problem, which provides details and requirements for solving it.
     */
    @OneToOne(fetch = FetchType.LAZY, cascade = [CascadeType.ALL])
    @JoinColumn(name = "description_id", nullable = false)
    @Audited(withModifiedFlag = true, modifiedColumnName = "description_id_mod")
    var description: Attachment,
    /**
     * Time limit for solving the problem, in milliseconds.
     */
    @Column(name = "time_limit_ms", nullable = false)
    var timeLimitMs: Int,
    /**
     * Memory limit for solving the problem, in megabytes.
     */
    @Column(name = "memory_limit_mb", nullable = false)
    var memoryLimitMb: Int,
    /**
     * Input format for the problem, which specifies how the input data is structured.
     */
    @OneToOne(fetch = FetchType.LAZY, cascade = [CascadeType.ALL])
    @JoinColumn(name = "test_cases_id", nullable = false)
    @Audited(withModifiedFlag = true, modifiedColumnName = "test_cases_id_mod")
    var testCases: Attachment,
    /**
     * How the output of each run is compared with the expected output of the test cases.
     */
    @Column(name = "checker_type", nullable = false)
    @Enumerated(EnumType.STRING)
    var checkerType: CheckerType = CheckerType.TOKENS,
    /**
     * The absolute or relative error accepted by the [CheckerType.FLOAT] checker; null for the other checkers.
     */
    @Column(name = "float_tolerance")
    var floatTolerance: Double? = null,
    /**
     * The source code of the [CheckerType.CUSTOM] checker; null for the other checkers.
     */
    @OneToOne(fetch = FetchType.LAZY, cascade = [CascadeType.ALL])
    @JoinColumn(name = "checker_id")
    @Audited(withModifiedFlag = true, modifiedColumnName = "checker_id_mod")
    var checker: Attachment? = null,
    /**
     * The language of the [CheckerType.CUSTOM] checker; null for the other checkers.
     */
    @Column(name = "checker_language")
    @Enumerated(EnumType.STRING)
    var checkerLanguage: Submission.Language? = null,
) : BaseEntity(id, createdAt, updatedAt, deletedAt, version) {
    enum class CheckerType {
        /**
         * Whitespace-separated tokens must be equal (case-sensitive).
         */
        TOKENS,

        /**
         * Like [TOKENS], but numeric tokens may differ within the problem's float tolerance.
         */
        FLOAT,

        /**
         * The problem's [checker] program, run with the input and the output of each run, decides the verdict: it exits
         * with 42 to accept and 43 to reject. Its test cases have no expected outputs.
         */
        CUSTOM,
    }
}
