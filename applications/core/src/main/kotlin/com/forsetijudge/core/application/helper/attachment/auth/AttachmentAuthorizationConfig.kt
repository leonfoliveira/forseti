package com.forsetijudge.core.application.helper.attachment.auth

import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException

abstract class AttachmentAuthorizationConfig {
    /**
     * Authorizes the upload of an attachment in a contest by a member.
     *
     * @param contest The contest where the attachment is being uploaded.
     * @param member The member attempting the upload, or null if the user is a spectator
     * @throws ForbiddenException if the upload is not authorized.
     */
    fun authorizeUpload(
        contest: Contest,
        member: Member?,
    ) {
        when (member?.type) {
            Member.Type.ROOT,
            Member.Type.ADMIN,
            -> authorizeAdminUpload(contest, member)

            Member.Type.JUDGE -> authorizeJudgeUpload(contest, member)

            Member.Type.STAFF -> authorizeStaffUpload(contest, member)

            Member.Type.AUDITOR -> throw ForbiddenException("Auditors cannot upload attachments")

            Member.Type.CONTESTANT,
            Member.Type.UNOFFICIAL_CONTESTANT,
            -> authorizeContestantUpload(contest, member)

            null -> throw ForbiddenException("Spectators cannot upload attachments")
        }
    }

    /** Download authorizations
     *
     * Authorizes the download of an attachment in a contest by a member.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param member The member attempting the download, or null if the user is a spectator
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    fun authorizeDownload(
        contest: Contest,
        member: Member?,
        attachment: Attachment,
    ) {
        when (member?.type) {
            Member.Type.ROOT,
            Member.Type.ADMIN,
            -> authorizeAdminDownload(contest, member, attachment)

            Member.Type.JUDGE -> authorizeJudgeDownload(contest, member, attachment)

            Member.Type.STAFF -> authorizeStaffDownload(contest, member, attachment)

            Member.Type.AUDITOR -> authorizeAuditorDownload(contest, member, attachment)

            Member.Type.CONTESTANT,
            Member.Type.UNOFFICIAL_CONTESTANT,
            -> authorizeContestantDownload(contest, member, attachment)

            null -> authorizeSpectatorDownload(contest, attachment)
        }
    }

    // Upload authorizations

    /**
     * Authorizes the upload of an attachment in a contest by an admin member.
     *
     * @param contest The contest where the attachment is being uploaded.
     * @param member The admin member attempting the upload.
     * @throws ForbiddenException if the upload is not authorized.
     */
    abstract fun authorizeAdminUpload(
        contest: Contest,
        member: Member,
    )

    /**
     * Authorizes the upload of an attachment in a contest by a judge member.
     *
     * @param contest The contest where the attachment is being uploaded.
     * @param member The judge member attempting the upload.
     * @throws ForbiddenException if the upload is not authorized.
     */
    abstract fun authorizeJudgeUpload(
        contest: Contest,
        member: Member,
    )

    /**
     * Authorizes the upload of an attachment in a contest by a staff member.
     *
     * @param contest The contest where the attachment is being uploaded.
     * @param member The staff member attempting the upload.
     * @throws ForbiddenException if the upload is not authorized.
     */
    abstract fun authorizeStaffUpload(
        contest: Contest,
        member: Member,
    )

    /**
     * Authorizes the upload of an attachment in a contest by a contestant member.
     *
     * @param contest The contest where the attachment is being uploaded.
     * @param member The contestant member attempting the upload.
     * @throws ForbiddenException if the upload is not authorized.
     */
    abstract fun authorizeContestantUpload(
        contest: Contest,
        member: Member,
    )

    // Download authorizations

    /**
     * Authorizes the download of an attachment in a contest by an admin member.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param member The admin member attempting the download.
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    abstract fun authorizeAdminDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    )

    /**
     * Authorizes the download of an attachment in a contest by a judge member.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param member The judge member attempting the download.
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    abstract fun authorizeJudgeDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    )

    /**
     * Authorizes the download of an attachment in a contest by a staff member.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param member The staff member attempting the download.
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    abstract fun authorizeStaffDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    )

    /**
     * Authorizes the download of an attachment in a contest by an auditor member.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param member The auditor member attempting the download.
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    abstract fun authorizeAuditorDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    )

    /**
     * Authorizes the download of an attachment in a contest by a contestant member.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param member The contestant member attempting the download.
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    abstract fun authorizeContestantDownload(
        contest: Contest,
        member: Member,
        attachment: Attachment,
    )

    /**
     * Authorizes the download of an attachment in a contest by a spectator user.
     *
     * @param contest The contest where the attachment is being downloaded.
     * @param attachment The attachment being downloaded.
     * @throws ForbiddenException if the download is not authorized.
     */
    abstract fun authorizeSpectatorDownload(
        contest: Contest,
        attachment: Attachment,
    )
}
