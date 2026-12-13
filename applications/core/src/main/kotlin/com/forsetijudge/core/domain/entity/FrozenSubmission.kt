package com.forsetijudge.core.domain.entity

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.Id
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.OneToOne
import jakarta.persistence.Table
import org.hibernate.annotations.SQLRestriction
import java.time.OffsetDateTime
import java.util.UUID

/**
 * A frozen submission is a snapshot of a submission at a specific point in time, typically used for contest freezing scenarios.
 */
@Entity
@Table(name = "frozen_submission")
@SQLRestriction("deleted_at IS NULL")
class FrozenSubmission(
    @Id
    val id: UUID,
    @Column(name = "created_at", nullable = false)
    val createdAt: OffsetDateTime,
    @Column(name = "updated_at", nullable = false)
    var updatedAt: OffsetDateTime,
    @Column(name = "deleted_at")
    var deletedAt: OffsetDateTime? = null,
    @Column(name = "version", nullable = false)
    var version: Long,
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    val contest: Contest,
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    val member: Member,
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(nullable = false)
    val problem: Problem,
    @Column("language", nullable = false)
    @Enumerated(EnumType.STRING)
    val language: Submission.Language,
    @Column("status", nullable = false)
    @Enumerated(EnumType.STRING)
    var status: Submission.Status,
    @Column("answer")
    @Enumerated(EnumType.STRING)
    var answer: Submission.Answer? = null,
    @Column("recommended_answer")
    @Enumerated(EnumType.STRING)
    var recommendedAnswer: Submission.Answer? = null,
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "code_id", nullable = false)
    val code: Attachment,
    @Column("judging_id", nullable = false)
    var judgingId: UUID,
) {
    fun unfreeze(): Submission =
        Submission(
            id = this.id,
            createdAt = this.createdAt,
            updatedAt = this.updatedAt,
            deletedAt = this.deletedAt,
            version = this.version,
            contest = this.contest,
            member = this.member,
            problem = this.problem,
            language = this.language,
            status = this.status,
            answer = this.answer,
            recommendedAnswer = this.recommendedAnswer,
            code = this.code,
            judgingId = this.judgingId,
        )
}

fun Submission.freeze(): FrozenSubmission =
    FrozenSubmission(
        id = this.id,
        createdAt = this.createdAt,
        updatedAt = this.updatedAt,
        deletedAt = this.deletedAt,
        version = this.version,
        contest = this.contest,
        member = this.member,
        problem = this.problem,
        language = this.language,
        status = this.status,
        answer = this.answer,
        recommendedAnswer = this.recommendedAnswer,
        code = this.code,
        judgingId = this.judgingId,
    )
