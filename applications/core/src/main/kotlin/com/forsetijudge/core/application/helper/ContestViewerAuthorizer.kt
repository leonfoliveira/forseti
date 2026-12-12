package com.forsetijudge.core.application.helper

import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.stereotype.Component

/**
 * Authorizes reading the content of a contest that every dashboard shows (announcements, clarifications and the
 * submission list), which spectators without a session can also read.
 */
@Component
class ContestViewerAuthorizer(
    private val memberRepository: MemberRepository,
    private val dateTimeUtil: DateTimeUtil,
) {
    /**
     * Resolves who is viewing the contest and checks they can read its content, with the rules of their dashboard:
     * contestants only after the contest starts, and anyone without a member of this contest as a spectator, after
     * the contest starts and only when spectators are enabled.
     *
     * @param contest The contest being read.
     * @return The current member of the contest (or ROOT), or null for a spectator.
     * @throws ForbiddenException If the viewer cannot read the contest content.
     */
    fun authorize(contest: Contest): Member? {
        val member =
            AuthenticationHelper.getCurrentMemberIdNullable()?.let {
                memberRepository.findByIdAndContestIdOrRoot(it, contest.id)
            }

        if (member == null) {
            ContestAuthorizer(contest)
                .requireContestStarted(dateTimeUtil.now())
                .throwIfErrors()
            if (!contest.settings.isSpectatorEnabled) {
                throw ForbiddenException("Spectator is not enabled for contest with id ${contest.id}")
            }
            return null
        }

        val authorizer = ContestAuthorizer(contest, member).requireMemberToBelong()
        if (member.type in CONTESTANT_TYPES) {
            authorizer.requireContestStarted(dateTimeUtil.now())
        }
        authorizer.throwIfErrors()
        return member
    }

    companion object {
        val CONTESTANT_TYPES = setOf(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT)
    }
}
