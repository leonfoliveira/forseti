package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.util.IdGenerator
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.FetchType
import jakarta.persistence.JoinColumn
import jakarta.persistence.ManyToOne
import jakarta.persistence.Table
import org.hibernate.annotations.SQLRestriction
import org.hibernate.envers.Audited
import java.time.OffsetDateTime
import java.util.UUID

@Entity
@Table(name = "print_request")
@Audited(withModifiedFlag = true)
@SQLRestriction("deleted_at IS NULL")
class PrintRequest(
    id: UUID = IdGenerator.getUUID(),
    createdAt: OffsetDateTime = OffsetDateTime.now(),
    updatedAt: OffsetDateTime = OffsetDateTime.now(),
    deletedAt: OffsetDateTime? = null,
    version: Long = 1L,
    /**
     * The contest this print request belongs to.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "contest_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val contest: Contest,
    /**
     * The contestant who requested the print.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "member_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val member: Member,
    /**
     * The SUBMISSION_CODE attachment to print. It is either the code of a submission or a file uploaded only to be printed.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "attachment_id", nullable = false)
    @Audited(withModifiedFlag = false)
    val attachment: Attachment,
    /**
     * The status of the print request.
     */
    @Column("status", nullable = false)
    @Enumerated(EnumType.STRING)
    var status: Status = Status.PENDING,
) : BaseEntity(id, createdAt, updatedAt, deletedAt, version) {
    enum class Status {
        /**
         * The print request is pending and has not been processed yet.
         */
        PENDING,

        /**
         * The print request has been completed successfully.
         */
        COMPLETED,

        /**
         * The print request has been refused and will not be processed.
         */
        REFUSED,
    }
}
