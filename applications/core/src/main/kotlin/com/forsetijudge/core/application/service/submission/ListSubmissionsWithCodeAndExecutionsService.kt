package com.forsetijudge.core.application.service.submission

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.submission.SubmissionWithCodeAndExecutionsResponseDTO
import com.forsetijudge.core.port.dto.response.submission.toWithCodeAndExecutionResponseDTOs
import com.forsetijudge.core.port.input.usecase.submission.ListSubmissionsWithCodeAndExecutionsUseCase
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.ExecutionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import com.forsetijudge.core.util.SafeLogger
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional

@Service
class ListSubmissionsWithCodeAndExecutionsService(
    private val contestRepository: ContestRepository,
    private val memberRepository: MemberRepository,
    private val submissionRepository: SubmissionRepository,
    private val executionRepository: ExecutionRepository,
) : ListSubmissionsWithCodeAndExecutionsUseCase {
    private val logger = SafeLogger(this::class)

    @Transactional(readOnly = true)
    override fun execute(command: ListSubmissionsWithCodeAndExecutionsUseCase.Command): List<SubmissionWithCodeAndExecutionsResponseDTO> {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()

        logger.info("Listing submissions with executions of contest with id: ${command.contestId} before: ${command.before}")

        val contest =
            contestRepository.findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN, Member.Type.JUDGE, Member.Type.AUDITOR)
            .throwIfErrors()

        val submissions = submissionRepository.findPageByContestId(contest.id, command.before, Params.PAGE_SIZE)
        val executions = executionRepository.findAllBySubmissionIdIn(submissions.map { it.id })
        return submissions.toWithCodeAndExecutionResponseDTOs(executions)
    }
}
