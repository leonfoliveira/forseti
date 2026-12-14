package com.forsetijudge.core.domain.model

import com.forsetijudge.core.domain.entity.Member

/**
 * A permission required to access an API path. Paths that require no entitlement are public.
 * Each [Member.Type] is granted a fixed set of entitlements, see [forType].
 */
enum class Entitlement {
    ANNOUNCEMENT_CREATE,

    ATTACHMENT_CREATE,

    BALLOON_LIST,
    BALLOON_DELIVER,

    CLARIFICATION_CREATE,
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
    DASHBOARD_JUDGE_READ,
    DASHBOARD_STAFF_READ,
    DASHBOARD_AUDITOR_READ,
    DASHBOARD_CONTESTANT_READ,

    PRINT_REQUEST_CREATE,
    PRINT_REQUEST_UPDATE_STATUS,
    PRINT_REQUEST_LIST,

    SESSION_READ,
    SESSION_DELETE,

    SUBMISSION_CREATE,
    SUBMISSION_RESUBMIT,
    SUBMISSION_RESUBMIT_ALL,
    SUBMISSION_UPDATE_ANSWER,
    SUBMISSION_LIST_FULL,
    SUBMISSION_LIST_WITH_CODE,
    SUBMISSION_LIST_MINE,
    ;

    companion object {
        private val ENTITLEMENTS_BY_TYPE: Map<Member.Type, Set<Entitlement>> =
            mapOf(
                Member.Type.ROOT to
                    setOf(
                        ANNOUNCEMENT_CREATE,
                        ATTACHMENT_CREATE,
                        BALLOON_LIST,
                        BALLOON_DELIVER,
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
                        PRINT_REQUEST_LIST,
                        SESSION_READ,
                        SESSION_DELETE,
                        SUBMISSION_RESUBMIT,
                        SUBMISSION_RESUBMIT_ALL,
                        SUBMISSION_UPDATE_ANSWER,
                        SUBMISSION_LIST_FULL,
                    ),
                Member.Type.ADMIN to
                    setOf(
                        ANNOUNCEMENT_CREATE,
                        ATTACHMENT_CREATE,
                        BALLOON_LIST,
                        BALLOON_DELIVER,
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
                        PRINT_REQUEST_LIST,
                        SESSION_READ,
                        SESSION_DELETE,
                        SUBMISSION_RESUBMIT,
                        SUBMISSION_RESUBMIT_ALL,
                        SUBMISSION_UPDATE_ANSWER,
                        SUBMISSION_LIST_FULL,
                    ),
                Member.Type.JUDGE to
                    setOf(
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
                        SUBMISSION_LIST_FULL,
                    ),
                Member.Type.STAFF to
                    setOf(
                        ATTACHMENT_CREATE,
                        BALLOON_LIST,
                        BALLOON_DELIVER,
                        DASHBOARD_STAFF_READ,
                        PRINT_REQUEST_CREATE,
                        PRINT_REQUEST_UPDATE_STATUS,
                        PRINT_REQUEST_LIST,
                        SESSION_READ,
                        SESSION_DELETE,
                        SUBMISSION_LIST_WITH_CODE,
                    ),
                Member.Type.AUDITOR to
                    setOf(
                        BALLOON_LIST,
                        DASHBOARD_AUDITOR_READ,
                        PRINT_REQUEST_LIST,
                        SESSION_READ,
                        SESSION_DELETE,
                        SUBMISSION_LIST_FULL,
                    ),
                Member.Type.CONTESTANT to
                    setOf(
                        ATTACHMENT_CREATE,
                        CLARIFICATION_CREATE,
                        DASHBOARD_CONTESTANT_READ,
                        PRINT_REQUEST_CREATE,
                        PRINT_REQUEST_LIST,
                        SESSION_READ,
                        SESSION_DELETE,
                        SUBMISSION_CREATE,
                        SUBMISSION_LIST_MINE,
                    ),
                Member.Type.UNOFFICIAL_CONTESTANT to
                    setOf(
                        ATTACHMENT_CREATE,
                        CLARIFICATION_CREATE,
                        DASHBOARD_CONTESTANT_READ,
                        PRINT_REQUEST_CREATE,
                        PRINT_REQUEST_LIST,
                        SESSION_READ,
                        SESSION_DELETE,
                        SUBMISSION_CREATE,
                        SUBMISSION_LIST_MINE,
                    ),
            )

        fun forType(type: Member.Type): Set<Entitlement> = ENTITLEMENTS_BY_TYPE.getValue(type)
    }
}
