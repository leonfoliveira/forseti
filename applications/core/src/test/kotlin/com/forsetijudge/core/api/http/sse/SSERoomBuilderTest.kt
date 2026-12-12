package com.forsetijudge.core.api.http.sse

import com.forsetijudge.core.util.IdGenerator
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class SSERoomBuilderTest {
    @Test
    fun `test buildAdminDashboardRoom`() {
        val contestId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildAdminDashboardRoom(contestId)
        assertEquals(roomName, "admin-dashboard-$contestId")
    }

    @Test
    fun `test buildAuditorDashboardRoom`() {
        val contestId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildAuditorDashboardRoom(contestId)
        assertEquals(roomName, "auditor-dashboard-$contestId")
    }

    @Test
    fun `test buildContestantDashboardRoom`() {
        val contestId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildContestantDashboardRoom(contestId)
        assertEquals(roomName, "contestant-dashboard-$contestId")
    }

    @Test
    fun `test buildJudgeDashboardRoom`() {
        val contestId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildJudgeDashboardRoom(contestId)
        assertEquals(roomName, "judge-dashboard-$contestId")
    }

    @Test
    fun `test buildSpectatorDashboardRoom`() {
        val contestId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildSpectatorDashboardRoom(contestId)
        assertEquals(roomName, "spectator-dashboard-$contestId")
    }

    @Test
    fun `test buildContestWaitingRoom`() {
        val contestId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildContestWaitingRoom(contestId)
        assertEquals(roomName, "contest-waiting-$contestId")
    }

    @Test
    fun `test buildMemberPrivateRoom`() {
        val memberId = IdGenerator.getUUID()
        val roomName = SSERoomBuilder.buildMemberPrivateRoom(memberId)
        assertEquals(roomName, "member-private-$memberId")
    }
}
