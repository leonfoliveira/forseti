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
@Table(name = "execution")
@Audited
@SQLRestriction("deleted_at IS NULL")
class Execution(
    id: UUID = IdGenerator.getUUID(),
    createdAt: OffsetDateTime = OffsetDateTime.now(),
    updatedAt: OffsetDateTime = OffsetDateTime.now(),
    deletedAt: OffsetDateTime? = null,
    version: Long = 1L,
    /**
     * The submission to which this execution belongs.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    @Audited(withModifiedFlag = false)
    val submission: Submission,
    /**
     * The answer after the execution of the submission.
     */
    @Column("answer")
    @Enumerated(EnumType.STRING)
    @Audited(withModifiedFlag = false)
    val answer: Submission.Answer,
    /**
     * Number of test cases in the execution.
     */
    @Column("total_test_cases", nullable = false)
    @Audited(withModifiedFlag = false)
    val totalTestCases: Int = 1,
    /**
     * Number of test cases that were accepted in the execution.
     */
    @Column("accepted_test_cases")
    @Audited(withModifiedFlag = false)
    val acceptedTestCases: Int,
    /**
     * The maximum cpu time a test case took during the execution in milliseconds.
     */
    @Column("max_cpu_time_ms")
    @Audited(withModifiedFlag = false)
    val maxCpuTimeMs: Long? = null,
    /**
     * The maximum clock time a test case took during the execution in milliseconds.
     */
    @Column("max_clock_time_ms")
    @Audited(withModifiedFlag = false)
    val maxClockTimeMs: Long? = null,
    /**
     * The maximum peak memory a test case took during the execution in kilobytes.
     */
    @Column("max_peak_memory_kb")
    @Audited(withModifiedFlag = false)
    val maxPeakMemoryKb: Long? = null,
    /**
     * The output of the execution: a zip with the input, answer, output and error of each test case run.
     */
    @OneToOne(fetch = FetchType.LAZY, cascade = [CascadeType.ALL])
    @JoinColumn(nullable = false)
    @Audited(withModifiedFlag = false)
    val output: Attachment? = null,
) : BaseEntity(id, createdAt, updatedAt, deletedAt, version)
