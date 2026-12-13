package com.forsetijudge.core.application.helper.attachment

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.bucket.AttachmentBucket
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Component
import java.util.UUID

@Component
class AttachmentCommiter(
    private val attachmentRepository: AttachmentRepository,
    private val attachmentBucket: AttachmentBucket,
    private val dateTimeUtil: DateTimeUtil,
) {
    private val logger = SafeLogger(this::class)

    /**
     * Commits an attachment by its ID and contest ID.
     *
     * @param attachmentId The ID of the attachment to commit.
     * @param contestId The ID of the contest associated with the attachment.
     * @param context The context of the attachment.
     * @return The committed attachment.
     */
    fun commit(
        attachmentId: UUID,
        contestId: UUID,
        context: Attachment.Context,
    ): Attachment {
        logger.info("Committing attachment with id: $attachmentId in contest with id: $contestId and context: $context")

        val attachment =
            attachmentRepository.findByIdAndContestId(attachmentId, contestId)
                ?: throw NotFoundException("Attachment with id $attachmentId not found in contest with id $contestId")

        markAsCommitted(attachment, context)
        attachmentRepository.save(attachment)

        logger.info("Attachment committed successfully")
        return attachment
    }

    /**
     * Commits several attachments of the same contest using a single query to load them.
     *
     * @param contestId The ID of the contest associated with the attachments.
     * @param requests The attachments to commit, each with its expected context.
     * @return The committed attachments by their IDs.
     */
    fun commitAll(
        contestId: UUID,
        requests: List<Request>,
    ): Map<UUID, Attachment> {
        if (requests.isEmpty()) return emptyMap()
        logger.info("Committing ${requests.size} attachments in contest with id: $contestId")

        val attachments =
            attachmentRepository
                .findAllByIdInAndContestId(requests.map { it.attachmentId }.distinct(), contestId)
                .associateBy { it.id }

        requests.forEach { request ->
            val attachment =
                attachments[request.attachmentId]
                    ?: throw NotFoundException("Attachment with id ${request.attachmentId} not found in contest with id $contestId")
            markAsCommitted(attachment, request.context)
        }
        attachmentRepository.saveAll(attachments.values.toList())

        logger.info("Attachments committed successfully")
        return attachments
    }

    private fun markAsCommitted(
        attachment: Attachment,
        context: Attachment.Context,
    ) {
        if (attachment.isCommited) {
            throw ConflictException("Attachment with id ${attachment.id} is already commited")
        }
        if (attachment.context != context) {
            throw ForbiddenException("Attachment with id ${attachment.id} has invalid context ${attachment.context}")
        }
        // Past the window, the cleanup may be deleting the object at this moment, so it must be uploaded again
        val commitDeadline = attachment.updatedAt.plusSeconds(Params.ATTACHMENT_COMMIT_WINDOW_SECONDS)
        if (dateTimeUtil.now().isAfter(commitDeadline)) {
            throw BusinessException("Attachment with id ${attachment.id} has expired and must be uploaded again")
        }

        val size =
            attachmentBucket.getSize(attachment)
                ?: throw BusinessException("Attachment with id ${attachment.id} has not been uploaded")
        if (size > Params.ATTACHMENT_MAX_SIZE_BYTES) {
            throw BusinessException("Attachment with id ${attachment.id} must be at most 10 MiB")
        }
        attachment.isCommited = true
    }

    data class Request(
        val attachmentId: UUID,
        val context: Attachment.Context,
    )
}
