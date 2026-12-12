package com.forsetijudge.core.api.http.sse

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

@Service
class SSEAuthorizer(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val dateTimeUtil: DateTimeUtil,
) {
    /**
     * Authorizes the current user to access the admin dashboard room of a contest.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest or member is not found.
     * @throws ForbiddenException if the member does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToAdminDashboardRoom(contestId: UUID) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        val contest =
            contestRepository.findById(contestId)
                ?: throw NotFoundException("Could not find contest with id: $contestId")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .throwIfErrors()
    }

    /**
     * Authorizes the current user to access the judge dashboard room of a contest.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest or member is not found.
     * @throws ForbiddenException if the member does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToJudgeDashboardRoom(contestId: UUID) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        val contest =
            contestRepository.findById(contestId)
                ?: throw NotFoundException("Could not find contest with id: $contestId")
        val member =
            memberRepository.findByIdAndContestId(contextMemberId, contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.JUDGE)
            .throwIfErrors()
    }

    /**
     * Authorizes the current user to access the staff dashboard room of a contest.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest or member is not found.
     * @throws ForbiddenException if the member does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToStaffDashboardRoom(contestId: UUID) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        val contest =
            contestRepository.findById(contestId)
                ?: throw NotFoundException("Could not find contest with id: $contestId")
        val member =
            memberRepository.findByIdAndContestId(contextMemberId, contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.STAFF)
            .throwIfErrors()
    }

    /**
     * Authorizes the current user to access the auditor dashboard room of a contest.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest or member is not found.
     * @throws ForbiddenException if the member does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToAuditorDashboardRoom(contestId: UUID) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        val contest =
            contestRepository.findById(contestId)
                ?: throw NotFoundException("Could not find contest with id: $contestId")
        val member =
            memberRepository.findByIdAndContestId(contextMemberId, contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.AUDITOR)
            .throwIfErrors()
    }

    /**
     * Authorizes the current user to access the contestant dashboard room of a contest.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest or member is not found.
     * @throws ForbiddenException if the member does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToContestantDashboardRoom(contestId: UUID) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        val contest =
            contestRepository.findById(contestId)
                ?: throw NotFoundException("Could not find contest with id: $contestId")
        val member =
            memberRepository.findByIdAndContestId(contextMemberId, contestId)
                ?: throw NotFoundException("Could not find member with id: $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.CONTESTANT, Member.Type.UNOFFICIAL_CONTESTANT)
            .requireContestStarted(dateTimeUtil.now())
            .throwIfErrors()
    }

    /**
     * Authorizes to access the spectator dashboard room of a contest.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest is not found.
     * @throws ForbiddenException if the spectator does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToSpectatorDashboardRoom(contestId: UUID) {
        val contest =
            contestRepository.findById(contestId)
                ?: throw NotFoundException("Could not find contest with id: $contestId")

        ContestAuthorizer(contest, null)
            .requireContestStarted(dateTimeUtil.now())
            .throwIfErrors()

        if (!contest.settings.isSpectatorEnabled) {
            throw ForbiddenException("Spectators are not enabled for this contest")
        }
    }

    /**
     * Authorizes to access the waiting room of a contest. The room only streams public contest information, so it is
     * open to everyone, signed in or not.
     *
     * @param contestId The ID of the contest for which access is being requested.
     * @throws NotFoundException if the contest is not found.
     */
    @Transactional(readOnly = true)
    fun authorizeToContestWaitingRoom(contestId: UUID) {
        contestRepository.findById(contestId)
            ?: throw NotFoundException("Could not find contest with id: $contestId")
    }

    /**
     * Authorizes the current user to access their private room.
     *
     * @param memberId The ID of the member for which access is being requested.
     * @throws ForbiddenException if the member does not have the required permissions.
     */
    @Transactional(readOnly = true)
    fun authorizeToMemberPrivateRoom(memberId: UUID) {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        if (contextMemberId != memberId) {
            throw ForbiddenException("You are not authorized to access this private room.")
        }
    }
}
