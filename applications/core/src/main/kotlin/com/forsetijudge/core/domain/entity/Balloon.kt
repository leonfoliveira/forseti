package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.util.IdGenerator
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import org.hibernate.annotations.SQLRestriction
import org.hibernate.envers.Audited
import java.time.OffsetDateTime
import java.util.UUID

/**
 * A balloon staff deliver to a contestant for the first accepted submission of a problem.
 */
@Entity
@Table(name = "balloon")
@Audited(withModifiedFlag = true)
@SQLRestriction("deleted_at IS NULL")
class Balloon(
    id: UUID = IdGenerator.getUUID(),
    createdAt: OffsetDateTime = OffsetDateTime.now(),
    updatedAt: OffsetDateTime = OffsetDateTime.now(),
    deletedAt: OffsetDateTime? = null,
    version: Long = 1L,
    /**
     * The contest this balloon belongs to.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contest_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val contest: Contest,
    /**
     * The contestant who solved the problem.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val member: Member,
    /**
     * The solved problem, whose letter and color identify the balloon.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "problem_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val problem: Problem,
    /**
     * The first accepted submission of the contestant on the problem.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "submission_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val submission: Submission,
    /**
     * When staff delivered the balloon, or null while it waits in the queue.
     */
    @Column(name = "delivered_at")
    var deliveredAt: OffsetDateTime? = null,
) : BaseEntity(id, createdAt, updatedAt, deletedAt, version)
