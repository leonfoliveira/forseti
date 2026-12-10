package com.forsetijudge.core.application.helper.attachment.auth

import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import java.time.OffsetDateTime

class ProblemDescriptionAuthorizationConfig(
    private val now: OffsetDateTime,
) : AttachmentAuthorizationConfig() {
    // Upload authorizations

    override fun authorizeAdminUpload(
        contest: Contest,
        member: Member,
    ) {
        ContestAuthorizer(contest, member).requireMemberToBelong().throwIfErrors()
    }

    override fun authorizeJudgeUpload(
        contest: Contest,
        member: Member,
    ) = throw ForbiddenException("Judges cannot upload problem description attachments")

    override fun authorizeStaffUpload(
        contest: Contest,
        member: Member,
    ) = throw ForbiddenException("Staff cannot upload problem description attachments")

    override fun authorizeContestantUpload(
        contest: Contest,
        member: Member,
    ) = throw ForbiddenException("Contestants cannot upload problem description attachments")

    // Download authorizations

    override fun authorizeAdminDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member).requireMemberToBelong().throwIfErrors()
    }

    override fun authorizeJudgeDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member).requireMemberToBelong().throwIfErrors()
    }

    override fun authorizeStaffDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member).requireMemberToBelong().throwIfErrors()
    }

    override fun authorizeAuditorDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member).requireMemberToBelong().throwIfErrors()
    }

    override fun authorizeContestantDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireContestStarted(now)
            .throwIfErrors()
    }

    override fun authorizeSpectatorDownload(
        contest: Contest,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest)
            .requireContestStarted(now)
            .throwIfErrors()

        if (!contest.settings.isSpectatorEnabled) {
            throw ForbiddenException("Spectators cannot download problem description attachments for private contests")
        }
    }
}
