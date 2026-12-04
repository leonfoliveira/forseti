package com.forsetijudge.core.infrastructure.sqs.adapter

import com.forsetijudge.core.port.output.queue.AutoFreezeQueueProducer
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test
import org.mockito.kotlin.argumentCaptor
import org.mockito.kotlin.mock
import org.mockito.kotlin.verify
import org.mockito.kotlin.whenever
import software.amazon.awssdk.services.scheduler.SchedulerClient
import software.amazon.awssdk.services.scheduler.model.CreateScheduleRequest
import software.amazon.awssdk.services.scheduler.model.DeleteScheduleRequest
import tools.jackson.databind.ObjectMapper
import java.time.OffsetDateTime
import java.util.UUID

class SQSSchedulerTest {
    @Test
    fun `creates and deletes schedules in the configured group`() {
        val client = mock<SchedulerClient>()
        val objectMapper = mock<ObjectMapper>()
        val message = AutoFreezeQueueProducer.Message(UUID.randomUUID())
        whenever(objectMapper.writeValueAsString(message)).thenReturn("{}")
        val scheduler = SQSScheduler(client, objectMapper, "queue-arn", "role-arn", "staging-group")

        scheduler.schedule(message, OffsetDateTime.parse("2026-01-01T10:00:00Z"), "auto-freeze-test")
        scheduler.cancel("auto-freeze-test")

        val create = argumentCaptor<CreateScheduleRequest>()
        val delete = argumentCaptor<DeleteScheduleRequest>()
        verify(client).createSchedule(create.capture())
        verify(client).deleteSchedule(delete.capture())
        assertEquals("staging-group", create.firstValue.groupName())
        assertEquals("staging-group", delete.firstValue.groupName())
        assertEquals("queue-arn", create.firstValue.target().arn())
        assertEquals("role-arn", create.firstValue.target().roleArn())
    }

    @Test
    fun `uses the default group when none is configured`() {
        val client = mock<SchedulerClient>()
        val scheduler = SQSScheduler(client, mock(), "queue-arn", "role-arn")

        scheduler.cancel("auto-freeze-test")

        val delete = argumentCaptor<DeleteScheduleRequest>()
        verify(client).deleteSchedule(delete.capture())
        assertEquals("default", delete.firstValue.groupName())
    }
}
