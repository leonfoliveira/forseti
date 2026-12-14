package com.forsetijudge.core.domain.model

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Entitlement.ANNOUNCEMENT_CREATE
import com.forsetijudge.core.domain.model.Entitlement.ATTACHMENT_CREATE
import com.forsetijudge.core.domain.model.Entitlement.BALLOON_DELIVER
import com.forsetijudge.core.domain.model.Entitlement.BALLOON_LIST
import com.forsetijudge.core.domain.model.Entitlement.CLARIFICATION_ANSWER
import com.forsetijudge.core.domain.model.Entitlement.CLARIFICATION_CREATE
import com.forsetijudge.core.domain.model.Entitlement.CLARIFICATION_PUBLISH
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_CREATE
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_DELETE
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_FORCE_END
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_FORCE_START
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_FREEZE
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_LIST
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_PAUSE
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_RESUME
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_UNFREEZE
import com.forsetijudge.core.domain.model.Entitlement.CONTEST_UPDATE
import com.forsetijudge.core.domain.model.Entitlement.DASHBOARD_ADMIN_READ
import com.forsetijudge.core.domain.model.Entitlement.DASHBOARD_AUDITOR_READ
import com.forsetijudge.core.domain.model.Entitlement.DASHBOARD_CONTESTANT_READ
import com.forsetijudge.core.domain.model.Entitlement.DASHBOARD_JUDGE_READ
import com.forsetijudge.core.domain.model.Entitlement.DASHBOARD_STAFF_READ
import com.forsetijudge.core.domain.model.Entitlement.PRINT_REQUEST_CREATE
import com.forsetijudge.core.domain.model.Entitlement.PRINT_REQUEST_LIST
import com.forsetijudge.core.domain.model.Entitlement.PRINT_REQUEST_UPDATE_STATUS
import com.forsetijudge.core.domain.model.Entitlement.SESSION_DELETE
import com.forsetijudge.core.domain.model.Entitlement.SESSION_READ
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_CREATE
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_LIST_FULL
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_LIST_MINE
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_LIST_WITH_CODE
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_RESUBMIT
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_RESUBMIT_ALL
import com.forsetijudge.core.domain.model.Entitlement.SUBMISSION_UPDATE_ANSWER
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.api.Test

class EntitlementTest {
    @Test
    fun `should have entitlements for ROOT`() {
        val rootEntitlements = Entitlement.forType(Member.Type.ROOT)
        assertEquals(
            setOf(
                PRINT_REQUEST_LIST,
                SUBMISSION_LIST_FULL,
                ANNOUNCEMENT_CREATE,
                BALLOON_LIST,
                BALLOON_DELIVER,
                ATTACHMENT_CREATE,
                CLARIFICATION_ANSWER,
                CLARIFICATION_PUBLISH,
                CONTEST_LIST,
                CONTEST_CREATE,
                CONTEST_UPDATE,
                CONTEST_DELETE,
                CONTEST_FORCE_START,
                CONTEST_FORCE_END,
                CONTEST_FREEZE,
                CONTEST_UNFREEZE,
                CONTEST_PAUSE,
                CONTEST_RESUME,
                DASHBOARD_ADMIN_READ,
                PRINT_REQUEST_CREATE,
                PRINT_REQUEST_UPDATE_STATUS,
                SESSION_READ,
                SESSION_DELETE,
                SUBMISSION_RESUBMIT,
                SUBMISSION_RESUBMIT_ALL,
                SUBMISSION_UPDATE_ANSWER,
            ),
            rootEntitlements,
        )
    }

    @Test
    fun `should have entitlements for ADMIN`() {
        val adminEntitlements = Entitlement.forType(Member.Type.ADMIN)
        assertEquals(
            setOf(
                PRINT_REQUEST_LIST,
                SUBMISSION_LIST_FULL,
                ANNOUNCEMENT_CREATE,
                BALLOON_LIST,
                BALLOON_DELIVER,
                ATTACHMENT_CREATE,
                CLARIFICATION_ANSWER,
                CLARIFICATION_PUBLISH,
                CONTEST_UPDATE,
                CONTEST_FORCE_START,
                CONTEST_FORCE_END,
                CONTEST_FREEZE,
                CONTEST_UNFREEZE,
                CONTEST_PAUSE,
                CONTEST_RESUME,
                DASHBOARD_ADMIN_READ,
                PRINT_REQUEST_CREATE,
                PRINT_REQUEST_UPDATE_STATUS,
                SESSION_READ,
                SESSION_DELETE,
                SUBMISSION_RESUBMIT,
                SUBMISSION_RESUBMIT_ALL,
                SUBMISSION_UPDATE_ANSWER,
            ),
            adminEntitlements,
        )
    }

    @Test
    fun `should have entitlements for JUDGE`() {
        val judgeEntitlements = Entitlement.forType(Member.Type.JUDGE)
        assertEquals(
            setOf(
                SUBMISSION_LIST_FULL,
                ATTACHMENT_CREATE,
                CLARIFICATION_ANSWER,
                CLARIFICATION_PUBLISH,
                DASHBOARD_JUDGE_READ,
                PRINT_REQUEST_CREATE,
                PRINT_REQUEST_UPDATE_STATUS,
                SESSION_READ,
                SESSION_DELETE,
                SUBMISSION_RESUBMIT,
                SUBMISSION_UPDATE_ANSWER,
            ),
            judgeEntitlements,
        )
    }

    @Test
    fun `should have entitlements for STAFF`() {
        val staffEntitlements = Entitlement.forType(Member.Type.STAFF)
        assertEquals(
            setOf(
                PRINT_REQUEST_LIST,
                SUBMISSION_LIST_WITH_CODE,
                BALLOON_LIST,
                BALLOON_DELIVER,
                ATTACHMENT_CREATE,
                DASHBOARD_STAFF_READ,
                PRINT_REQUEST_CREATE,
                PRINT_REQUEST_UPDATE_STATUS,
                SESSION_READ,
                SESSION_DELETE,
            ),
            staffEntitlements,
        )
    }

    @Test
    fun `should have entitlements for AUDITOR`() {
        val auditorEntitlements = Entitlement.forType(Member.Type.AUDITOR)
        assertEquals(
            setOf(
                PRINT_REQUEST_LIST,
                SUBMISSION_LIST_FULL,
                BALLOON_LIST,
                DASHBOARD_AUDITOR_READ,
                SESSION_READ,
                SESSION_DELETE,
            ),
            auditorEntitlements,
        )
    }

    @Test
    fun `should have entitlements for CONTESTANT`() {
        val contestantEntitlements = Entitlement.forType(Member.Type.CONTESTANT)
        assertEquals(
            setOf(
                PRINT_REQUEST_LIST,
                SUBMISSION_LIST_MINE,
                ATTACHMENT_CREATE,
                CLARIFICATION_CREATE,
                DASHBOARD_CONTESTANT_READ,
                PRINT_REQUEST_CREATE,
                SESSION_READ,
                SESSION_DELETE,
                SUBMISSION_CREATE,
            ),
            contestantEntitlements,
        )
    }

    @Test
    fun `should have entitlements for UNOFFICIAL_CONTESTANT`() {
        val unofficialContestantEntitlements = Entitlement.forType(Member.Type.UNOFFICIAL_CONTESTANT)
        assertEquals(
            setOf(
                PRINT_REQUEST_LIST,
                SUBMISSION_LIST_MINE,
                ATTACHMENT_CREATE,
                CLARIFICATION_CREATE,
                DASHBOARD_CONTESTANT_READ,
                PRINT_REQUEST_CREATE,
                SESSION_READ,
                SESSION_DELETE,
                SUBMISSION_CREATE,
            ),
            unofficialContestantEntitlements,
        )
    }
}
