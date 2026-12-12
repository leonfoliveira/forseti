package com.forsetijudge.core.application.helper.attachment.auth

import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import java.time.OffsetDateTime

class SubmissionCodeAuthorizationConfig(
    private val now: OffsetDateTime,
) : AttachmentAuthorizationConfig() {
    // Upload authorizations

    override fun authorizeAdminUpload(
        contest: Contest,
        member: Member,
    ) = throw ForbiddenException("Admins cannot upload submission code attachments")

    override fun authorizeJudgeUpload(
        contest: Contest,
        member: Member,
    ) = throw ForbiddenException("Judges cannot upload submission code attachments")

    override fun authorizeStaffUpload(
        contest: Contest,
        member: Member,
    ) = throw ForbiddenException("Staff cannot upload submission code attachments")

    override fun authorizeContestantUpload(
        contest: Contest,
        member: Member,
    ) {
        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireContestActive(now)
            .requireContestNotPaused()
            .throwIfErrors()
    }

    // Download authorizations

    override fun authorizeAdminDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .throwIfErrors()
    }

    override fun authorizeJudgeDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .throwIfErrors()
    }

    override fun authorizeStaffDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    ) {
        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .throwIfErrors()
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
            .requireContestStarted(now)
            .throwIfErrors()
        if (attachment.member?.id != member.id) {
            throw ForbiddenException("Contestants can only download their own submission code attachments")
        }
    }

    override fun authorizeSpectatorDownload(
        contest: Contest,
        attachment: Attachment,
    ) = throw ForbiddenException("Guest users cannot download submission code attachments")
}
