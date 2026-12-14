package com.forsetijudge.core.application.service.contest

import com.forsetijudge.core.application.helper.AuthenticationHelper
import com.forsetijudge.core.application.helper.BusinessEventPublisher
import com.forsetijudge.core.application.helper.ContestAuthorizer
import com.forsetijudge.core.application.helper.attachment.AttachmentCommiter
import com.forsetijudge.core.application.helper.problem.TestCasesValidator
import com.forsetijudge.core.application.helper.session.SessionDeleter
import com.forsetijudge.core.application.helper.session.SessionUpdater
import com.forsetijudge.core.domain.Params
import com.forsetijudge.core.domain.entity.Attachment
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.event.ContestEvent
import com.forsetijudge.core.domain.event.LeaderboardEvent
import com.forsetijudge.core.domain.exception.BusinessException
import com.forsetijudge.core.domain.exception.ConflictException
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.NotFoundException
import com.forsetijudge.core.port.dto.response.contest.ContestWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.dto.response.contest.toWithMembersAndProblemsResponseDTO
import com.forsetijudge.core.port.input.usecase.contest.UpdateContestUseCase
import com.forsetijudge.core.port.output.cryptography.Hasher
import com.forsetijudge.core.port.output.repository.AttachmentRepository
import com.forsetijudge.core.port.output.repository.ContestRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.ProblemRepository
import com.forsetijudge.core.util.DateTimeUtil
import com.forsetijudge.core.util.SafeLogger
import jakarta.validation.Valid
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import org.springframework.validation.annotation.Validated
import java.time.temporal.ChronoUnit
import java.util.UUID

@Service
@Validated
class UpdateContestService(
    private val contestRepository: ContestRepository,
    private val problemRepository: ProblemRepository,
    private val memberRepository: MemberRepository,
    private val attachmentRepository: AttachmentRepository,
    private val hasher: Hasher,
    private val testCasesValidator: TestCasesValidator,
    private val attachmentCommiter: AttachmentCommiter,
    private val sessionDeleter: SessionDeleter,
    private val sessionUpdater: SessionUpdater,
    private val businessEventPublisher: BusinessEventPublisher,
    private val dateTimeUtil: DateTimeUtil,
) : UpdateContestUseCase {
    private val logger = SafeLogger(this::class)

    /**
     * Updates an existing contest with the provided command data.
     *
     * @param command The command containing the data for updating the contest.
     * @return The updated contest entity.
     */
    @Transactional
    override fun execute(
        @Valid command: UpdateContestUseCase.Command,
    ): ContestWithMembersAndProblemsResponseDTO {
        val contextMemberId = AuthenticationHelper.getCurrentMemberId()
        val now = dateTimeUtil.now()

        logger.info("Updating contest with id: ${command.contestId} by member with id: $contextMemberId")

        val contest =
            contestRepository
                .findById(command.contestId)
                ?: throw NotFoundException("Could not find contest with id = ${command.contestId}")
        val member =
            memberRepository.findByIdAndContestIdOrRoot(contextMemberId, command.contestId)
                ?: throw NotFoundException("Could not find member with id = $contextMemberId in this contest")

        ContestAuthorizer(contest, member)
            .requireMemberToBelong()
            .requireMemberType(Member.Type.ROOT, Member.Type.ADMIN)
            .requireContestNotEnded(dateTimeUtil.now())
            .throwIfErrors()

        // The whole contest is replaced, so an update made from an outdated copy would undo the changes made since
        contest.requireVersion(command.version)

        if (command.members.any { it.type == Member.Type.ROOT }) {
            throw ForbiddenException("Contest cannot have ROOT members")
        }

        val isUpdatingStartAt =
            !command.startAt.truncatedTo(ChronoUnit.SECONDS).isEqual(contest.startAt.truncatedTo(ChronoUnit.SECONDS))
        if (isUpdatingStartAt) {
            if (contest.hasStarted(dateTimeUtil.now())) {
                throw ForbiddenException("Contest has already started and cannot have its start time updated")
            }

            if (command.startAt.isBefore(now)) {
                throw BusinessException("Contest start time must be in the future")
            }
        }

        val isUpdatingAutoFreezeAt =
            (command.autoFreezeAt != null && contest.autoFreezeAt == null) ||
                (command.autoFreezeAt == null && contest.autoFreezeAt != null) ||
                (
                    (
                        command.autoFreezeAt != null &&
                            !command.autoFreezeAt
                                .truncatedTo(ChronoUnit.SECONDS)
                                .isEqual(contest.autoFreezeAt!!.truncatedTo(ChronoUnit.SECONDS))
                    )
                )
        if (isUpdatingAutoFreezeAt) {
            if (contest.isFrozen(dateTimeUtil.now())) {
                throw ForbiddenException("Contest is already frozen and cannot have its freeze time updated")
            }

            if (command.autoFreezeAt != null && command.autoFreezeAt.isBefore(now)) {
                throw BusinessException("Contest freeze time must be before the end time and in the future")
            }
        }
        // Also checked when only endAt changes, so the contest never ends before its scheduled freeze
        if (command.autoFreezeAt != null && !command.autoFreezeAt.isBefore(command.endAt)) {
            throw BusinessException("Contest freeze time must be before the end time and in the future")
        }

        if (command.slug.lowercase() in Params.CONTEST_FORBIDDEN_SLUGS) {
            throw BusinessException("Contest slug '${command.slug}' is reserved")
        }

        if (contestRepository.existsBySlugAndIdNot(command.slug, contest.id)) {
            throw ConflictException("Contest with slug '${command.slug}' already exists")
        }

        // Members and problems are saved apart from the contest, so the version must change even if only they do
        contest.updatedAt = now
        contest.slug = command.slug
        contest.title = command.title
        contest.languages = command.languages
        contest.startAt = command.startAt
        contest.endAt = command.endAt
        contest.autoFreezeAt = command.autoFreezeAt
        contest.ipCIDRs = command.ipCIDRs
        contest.settings =
            Contest.Settings(
                autoJudgeMode = command.settings.autoJudgeMode,
                isClarificationEnabled = command.settings.isClarificationEnabled,
                isPrintRequestEnabled = command.settings.isPrintRequestEnabled,
                isBalloonEnabled = command.settings.isBalloonEnabled,
                isSpectatorEnabled = command.settings.isSpectatorEnabled,
            )

        val membersToCreate = command.members.filter { it.id == null }
        val problemsToCreate = command.problems.filter { it.id == null }
        val membersToUpdate = command.members.filter { it.id != null }
        val problemsToUpdate = command.problems.filter { it.id != null }
        val existingMembers = memberRepository.findAllByContestId(contest.id)
        val existingProblems = problemRepository.findAllByContestId(contest.id)
        val membersHash = existingMembers.associateBy { it.id }
        val problemsHash = existingProblems.associateBy { it.id }

        val committedAttachments = commitAttachments(contest, problemsToCreate, problemsToUpdate, problemsHash)

        val membersToUpdateIds = membersToUpdate.map { it.id }.toSet()
        val membersToDelete = existingMembers.filter { it.id !in membersToUpdateIds }
        deleteMembers(membersToDelete)

        // Cached leaderboard cells carry the problem letter and color, and count deleted problems
        val isLeaderboardOutdated =
            problemsToUpdate.any { problemDTO ->
                val problem = problemsHash[problemDTO.id]
                problem != null && (problem.letter != problemDTO.letter || problem.color != problemDTO.color.lowercase())
            }

        val createdMembers = membersToCreate.map { createMember(contest, it) }
        val createdProblems = problemsToCreate.map { createProblem(contest, it, committedAttachments) }
        memberRepository.saveAll(createdMembers)
        problemRepository.saveAll(createdProblems)

        // Read before updateMember changes them
        val membersToUpdateById = membersToUpdate.associateBy { it.id }
        val membersWithChangedSession =
            existingMembers
                .filter { existing ->
                    val memberDTO = membersToUpdateById[existing.id]
                    memberDTO != null && (existing.type != memberDTO.type || existing.name != memberDTO.name)
                }.map { it.id }
                .toSet()
        val updatedMembers = membersToUpdate.map { updateMember(membersHash, it) }
        val updatedProblems = problemsToUpdate.map { updateProblem(problemsHash, it, committedAttachments) }

        val problemsToUpdateIds = problemsToUpdate.map { it.id }.toSet()
        val problemsToDelete = existingProblems.filter { it.id !in problemsToUpdateIds }
        deleteProblems(problemsToDelete)

        memberRepository.saveAll(updatedMembers)
        problemRepository.saveAll(updatedProblems)
        contestRepository.save(contest)

        // Removed members are signed out only once nothing else can fail the update
        membersToDelete.forEach { sessionDeleter.deleteByMember(it) }
        // Members whose type changed get its entitlements and dashboard on their next request, without signing in again
        updatedMembers.filter { it.id in membersWithChangedSession }.forEach { sessionUpdater.updateMember(it) }
        businessEventPublisher.publish(ContestEvent.Updated(contest.id, member.id))
        // The schedule and the cache are changed after the commit, so a failed update leaves them untouched
        if (isUpdatingAutoFreezeAt) {
            businessEventPublisher.publish(ContestEvent.AutoFreezeRescheduled(contest.id, command.autoFreezeAt))
        }
        if (isLeaderboardOutdated || problemsToDelete.isNotEmpty()) {
            businessEventPublisher.publish(LeaderboardEvent.Invalidated(contest.id))
        }

        logger.info("Contest updated successfully with id: ${contest.id}")
        return contest.toWithMembersAndProblemsResponseDTO(
            members = (createdMembers + updatedMembers).sortedBy { it.createdAt },
            problems = (createdProblems + updatedProblems).sortedBy { it.letter },
        )
    }

    /**
     * Commits, in a single query, every attachment referenced by the problems being created or whose attachments are changing.
     *
     * @return The committed attachments by their IDs.
     */
    private fun commitAttachments(
        contest: Contest,
        problemsToCreate: List<UpdateContestUseCase.Command.Problem>,
        problemsToUpdate: List<UpdateContestUseCase.Command.Problem>,
        problemsHash: Map<UUID, Problem>,
    ): Map<UUID, Attachment> {
        val requests = mutableListOf<AttachmentCommiter.Request>()
        problemsToCreate.forEach {
            requests.add(AttachmentCommiter.Request(it.description.id, Attachment.Context.PROBLEM_DESCRIPTION))
            requests.add(AttachmentCommiter.Request(it.testCases.id, Attachment.Context.PROBLEM_TEST_CASES))
            it.checker?.let { checker -> requests.add(AttachmentCommiter.Request(checker.id, Attachment.Context.PROBLEM_CHECKER)) }
        }
        problemsToUpdate.forEach { problemDTO ->
            // Missing problems are reported by updateProblem
            val problem = problemsHash[problemDTO.id] ?: return@forEach
            if (problem.description.id != problemDTO.description.id) {
                requests.add(AttachmentCommiter.Request(problemDTO.description.id, Attachment.Context.PROBLEM_DESCRIPTION))
            }
            if (problem.testCases.id != problemDTO.testCases.id) {
                requests.add(AttachmentCommiter.Request(problemDTO.testCases.id, Attachment.Context.PROBLEM_TEST_CASES))
            }
            if (problemDTO.checker != null && problem.checker?.id != problemDTO.checker.id) {
                requests.add(AttachmentCommiter.Request(problemDTO.checker.id, Attachment.Context.PROBLEM_CHECKER))
            }
        }
        return attachmentCommiter.commitAll(contest.id, requests)
    }

    /**
     * Creates a new member for the given contest based on the provided DTO.
     */
    private fun createMember(
        contest: Contest,
        memberDTO: UpdateContestUseCase.Command.Member,
    ): Member {
        logger.info("Creating member with login: ${memberDTO.login}")

        // Forbid members to have ROOT login. It is required to ensure a root can sign-in in any contest.
        if (memberDTO.login == Member.ROOT_LOGIN) {
            throw ForbiddenException("Member login cannot be '${Member.ROOT_LOGIN}'")
        }

        val hashedPassword = hasher.hash(memberDTO.password!!)
        val member =
            Member(
                type = memberDTO.type,
                name = memberDTO.name,
                login = memberDTO.login,
                password = hashedPassword,
                ip = memberDTO.ip,
                contest = contest,
                createdAt = dateTimeUtil.now(),
                updatedAt = dateTimeUtil.now(),
            )

        return member
    }

    /**
     * Creates a new problem for the given contest based on the provided DTO.
     */
    private fun createProblem(
        contest: Contest,
        problemDTO: UpdateContestUseCase.Command.Problem,
        committedAttachments: Map<UUID, Attachment>,
    ): Problem {
        logger.info("Creating problem with title: ${problemDTO.title}")

        val description = committedAttachments.getValue(problemDTO.description.id)
        val testCases = committedAttachments.getValue(problemDTO.testCases.id)
        testCasesValidator.validate(testCases, problemDTO.checkerType)
        val checker = problemDTO.checker?.let { committedAttachments.getValue(it.id) }

        val problem =
            Problem(
                letter = problemDTO.letter,
                color = problemDTO.color.lowercase(),
                title = problemDTO.title,
                description = description,
                timeLimitMs = problemDTO.timeLimitMs,
                memoryLimitMb = problemDTO.memoryLimitMb,
                testCases = testCases,
                checkerType = problemDTO.checkerType,
                floatTolerance = problemDTO.floatTolerance,
                checker = checker,
                checkerLanguage = problemDTO.checkerLanguage,
                contest = contest,
                createdAt = dateTimeUtil.now(),
                updatedAt = dateTimeUtil.now(),
            )

        return problem
    }

    /**
     * Updates an existing member based on the provided DTO.
     *
     * @param membersHash A map of existing members keyed by their IDs.
     * @param memberDTO The DTO containing updated member information.
     * @return The updated member.
     * @throws NotFoundException If the member with the given ID is not found.
     */
    private fun updateMember(
        membersHash: Map<UUID, Member>,
        memberDTO: UpdateContestUseCase.Command.Member,
    ): Member {
        logger.info("Updating member with id: ${memberDTO.id}")

        val member =
            membersHash[memberDTO.id]
                ?: throw NotFoundException("Could not find member with id = ${memberDTO.id}")

        // A member with the ROOT login would keep ROOT from signing in to this contest
        if (memberDTO.login == Member.ROOT_LOGIN) {
            throw ForbiddenException("Member login cannot be '${Member.ROOT_LOGIN}'")
        }

        member.type = memberDTO.type
        member.name = memberDTO.name
        member.login = memberDTO.login
        member.ip = memberDTO.ip
        if (memberDTO.password != null) {
            member.password = hasher.hash(memberDTO.password)
        }

        return member
    }

    /**
     * Updates an existing problem based on the provided DTO.
     *
     * @param problemsHash A map of existing problems keyed by their IDs.
     * @param problemDTO The DTO containing updated problem information.
     * @param committedAttachments The attachments committed for this update, by their IDs.
     * @return The updated problem.
     * @throws NotFoundException If the problem or any referenced attachments are not found.
     */
    private fun updateProblem(
        problemsHash: Map<UUID, Problem>,
        problemDTO: UpdateContestUseCase.Command.Problem,
        committedAttachments: Map<UUID, Attachment>,
    ): Problem {
        logger.info("Updating problem with id: ${problemDTO.id}")

        val problem =
            problemsHash[problemDTO.id]
                ?: throw NotFoundException("Could not find problem with id = ${problemDTO.id}")

        if (problem.description.id != problemDTO.description.id) {
            problem.description = committedAttachments.getValue(problemDTO.description.id)
        }
        val isCustomCheckerChanging =
            (problem.checkerType == Problem.CheckerType.CUSTOM) != (problemDTO.checkerType == Problem.CheckerType.CUSTOM)
        if (problem.testCases.id != problemDTO.testCases.id) {
            val testCases = committedAttachments.getValue(problemDTO.testCases.id)
            testCasesValidator.validate(testCases, problemDTO.checkerType)
            problem.testCases = testCases
        } else if (isCustomCheckerChanging) {
            // CUSTOM test cases have no expected outputs, so the current ones must suit the new checker
            testCasesValidator.validate(problem.testCases, problemDTO.checkerType)
        }
        if (problemDTO.checker == null) {
            problem.checker = null
        } else if (problem.checker?.id != problemDTO.checker.id) {
            problem.checker = committedAttachments.getValue(problemDTO.checker.id)
        }

        problem.letter = problemDTO.letter
        problem.color = problemDTO.color.lowercase()
        problem.title = problemDTO.title
        problem.timeLimitMs = problemDTO.timeLimitMs
        problem.memoryLimitMb = problemDTO.memoryLimitMb
        problem.checkerType = problemDTO.checkerType
        problem.floatTolerance = problemDTO.floatTolerance
        problem.checkerLanguage = problemDTO.checkerLanguage

        return problem
    }

    /**
     * Marks the given members as deleted by setting their deletedAt timestamp.
     *
     * @param members The list of members to be marked as deleted.
     */
    private fun deleteMembers(members: List<Member>) {
        logger.info("Deleting members with ids: ${members.map { it.id }}")
        memberRepository.deleteAll(members)
    }

    /**
     * Marks the given problems as deleted by setting their deletedAt timestamp.
     *
     * @param problems The list of problems to be marked as deleted.
     */
    private fun deleteProblems(problems: List<Problem>) {
        logger.info("Deleting problems with ids: ${problems.map { it.id }}")
        val attachments = problems.flatMap { listOfNotNull(it.description, it.testCases, it.checker) }
        attachmentRepository.saveAll(attachments)
        problemRepository.deleteAll(problems)
    }
}
