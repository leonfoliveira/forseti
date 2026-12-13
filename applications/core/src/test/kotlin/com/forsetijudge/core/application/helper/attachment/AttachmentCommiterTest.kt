package com.forsetijudge.core.application.helper.attachment

import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.port.output.bucket.AttachmentBucket
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.util.IdGenerator
import com.forsetijudge.core.util.TestDateTimeUtil
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Assertions.assertFalse
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.doReturn
import org.mockito.kotlin.mock
import org.mockito.kotlin.never
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import java.time.OffsetDateTime

class AttachmentCommiterTest {
    private val attachmentRepository = mock<AttachmentRepository>()
    private val attachmentBucket =
        mock<AttachmentBucket> {
            on { getSize(any()) } doReturn 1L
        }
    private val now = OffsetDateTime.now()
    private val attachmentCommitter = AttachmentCommiter(attachmentRepository, attachmentBucket, TestDateTimeUtil.fixed(now))

    private val attachmentId = IdGenerator.getUUID()
    private val contestId = IdGenerator.getUUID()
    private val context = Attachment.Context.SUBMISSION_CODE

    @Test
    fun `should throw NotFoundException when attachment is not found`() {
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(null)

        assertThrows(NotFoundException::class.java) {
            attachmentCommitter.commit(attachmentId, contestId, context)
        }
    }

    @Test
    fun `should throw ConflictException when attachment is already committed`() {
        val attachment = MockEntityFactory.attachment(isCommited = true, context = context)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)

        assertThrows(ConflictException::class.java) {
            attachmentCommitter.commit(attachmentId, contestId, context)
        }
    }

    @Test
    fun `should throw BusinessException when attachment was last updated more than an hour ago`() {
        val attachment = MockEntityFactory.attachment(context = context)
        attachment.updatedAt = now.minusSeconds(Params.ATTACHMENT_COMMIT_WINDOW_SECONDS + 1)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)

        assertThrows(BusinessException::class.java) {
            attachmentCommitter.commit(attachmentId, contestId, context)
        }
        assertFalse(attachment.isCommited)
        verify(attachmentBucket, never()).getSize(any())
        verify(attachmentRepository, never()).save(any())
    }

    @Test
    fun `should commit attachment last updated exactly an hour ago`() {
        val attachment = MockEntityFactory.attachment(context = context)
        attachment.updatedAt = now.minusSeconds(Params.ATTACHMENT_COMMIT_WINDOW_SECONDS)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)

        attachmentCommitter.commit(attachmentId, contestId, context)

        assertTrue(attachment.isCommited)
    }

    @Test
    fun `should throw ForbiddenException when attachment context is invalid`() {
        val attachment = MockEntityFactory.attachment(context = Attachment.Context.PROBLEM_DESCRIPTION)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)

        assertThrows(ForbiddenException::class.java) {
            attachmentCommitter.commit(attachmentId, contestId, context)
        }
    }

    @Test
    fun `should commit attachment successfully`() {
        val attachment = MockEntityFactory.attachment(context = context)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)

        val committedAttachment = attachmentCommitter.commit(attachmentId, contestId, context)

        assertTrue(committedAttachment.isCommited)
        verify(attachmentRepository).save(committedAttachment)
    }

    @Test
    fun `should commit all attachments with a single query`() {
        val description = MockEntityFactory.attachment(context = Attachment.Context.PROBLEM_DESCRIPTION)
        val testCases = MockEntityFactory.attachment(context = Attachment.Context.PROBLEM_TEST_CASES)
        whenever(attachmentRepository.findAllByIdInAndContestId(listOf(description.id, testCases.id), contestId))
            .thenReturn(listOf(description, testCases))

        val committed =
            attachmentCommitter.commitAll(
                contestId,
                listOf(
                    AttachmentCommiter.Request(description.id, Attachment.Context.PROBLEM_DESCRIPTION),
                    AttachmentCommiter.Request(testCases.id, Attachment.Context.PROBLEM_TEST_CASES),
                ),
            )

        assertEquals(setOf(description.id, testCases.id), committed.keys)
        assertTrue(committed.values.all { it.isCommited })
        verify(attachmentRepository).saveAll(listOf(description, testCases))
    }

    @Test
    fun `should throw NotFoundException when any attachment of the batch is not found`() {
        whenever(attachmentRepository.findAllByIdInAndContestId(listOf(attachmentId), contestId)).thenReturn(emptyList())

        assertThrows(NotFoundException::class.java) {
            attachmentCommitter.commitAll(contestId, listOf(AttachmentCommiter.Request(attachmentId, context)))
        }
    }

    @Test
    fun `should throw ConflictException when any attachment of the batch is already committed`() {
        val attachment = MockEntityFactory.attachment(isCommited = true, context = context)
        whenever(attachmentRepository.findAllByIdInAndContestId(listOf(attachment.id), contestId)).thenReturn(listOf(attachment))

        assertThrows(ConflictException::class.java) {
            attachmentCommitter.commitAll(contestId, listOf(AttachmentCommiter.Request(attachment.id, context)))
        }
    }

    @Test
    fun `should throw BusinessException when the attachment data was never uploaded`() {
        val attachment = MockEntityFactory.attachment(context = context)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)
        whenever(attachmentBucket.getSize(attachment)).thenReturn(null)

        assertThrows(BusinessException::class.java) {
            attachmentCommitter.commit(attachmentId, contestId, context)
        }
        assertFalse(attachment.isCommited)
        verify(attachmentRepository, never()).save(any())
    }

    @ParameterizedTest
    @ValueSource(longs = [0, Params.ATTACHMENT_MAX_SIZE_BYTES])
    fun `should commit attachments up to the maximum size`(size: Long) {
        val attachment = MockEntityFactory.attachment(context = context)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)
        whenever(attachmentBucket.getSize(attachment)).thenReturn(size)

        assertTrue(attachmentCommitter.commit(attachmentId, contestId, context).isCommited)
    }

    @Test
    fun `should throw BusinessException when the attachment exceeds the maximum size`() {
        val attachment = MockEntityFactory.attachment(context = context)
        whenever(attachmentRepository.findByIdAndContestId(attachmentId, contestId)).thenReturn(attachment)
        whenever(attachmentBucket.getSize(attachment)).thenReturn(Params.ATTACHMENT_MAX_SIZE_BYTES + 1)

        assertThrows(BusinessException::class.java) {
            attachmentCommitter.commit(attachmentId, contestId, context)
        }
        verify(attachmentRepository, never()).save(any())
    }

    @Test
    fun `should commit none of the batch when any attachment exceeds the maximum size`() {
        val description = MockEntityFactory.attachment(context = Attachment.Context.PROBLEM_DESCRIPTION)
        val testCases = MockEntityFactory.attachment(context = Attachment.Context.PROBLEM_TEST_CASES)
        whenever(attachmentRepository.findAllByIdInAndContestId(listOf(description.id, testCases.id), contestId))
            .thenReturn(listOf(description, testCases))
        whenever(attachmentBucket.getSize(testCases)).thenReturn(Params.ATTACHMENT_MAX_SIZE_BYTES + 1)

        assertThrows(BusinessException::class.java) {
            attachmentCommitter.commitAll(
                contestId,
                listOf(
                    AttachmentCommiter.Request(description.id, Attachment.Context.PROBLEM_DESCRIPTION),
                    AttachmentCommiter.Request(testCases.id, Attachment.Context.PROBLEM_TEST_CASES),
                ),
            )
        }
        verify(attachmentRepository, never()).saveAll(any<List<Attachment>>())
    }
}
