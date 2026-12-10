package com.forsetijudge.core.port.output.repository

import com.forsetijudge.core.domain.entity.Member
import java.util.UUID

/**
 * Accessor for persistence operations related to Member entity
 */
interface MemberRepository : BaseRepository<Member> {
    /**
     * Finds a member by its ID and contest ID.
     *
     * @param id The ID of the member.
     * @param contestId The ID of the contest.
     * @return The member if found, or null if not found.
     */
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Member?

    /**
     * Finds a member by its ID and contest ID or if the contest is null.
     *
     * @param id The ID of the member.
     * @param contestId The ID of the contest.
     * @return The member if found, or null if not found.
     */
    fun findByIdAndContestIdOrContestIsNull(
        id: UUID,
        contestId: UUID,
    ): Member?

    /**
     * Finds a member by its login and contest ID or if the contest is null.
     *
     * @param login The login of the member.
     * @return The member if found, or null if not found.
     */
    fun findByLoginAndContestIsNull(login: String): Member?

    /**
     * Finds a member by its login and contest ID or if the contest is null.
     *
     * @param login The login of the member.
     * @param contestId The ID of the contest.
     * @return The member if found, or null if not found.
     */
    fun findByLoginAndContestIdOrContestIsNull(
        login: String,
        contestId: UUID,
    ): Member?

    /**
     * Finds all members of a contest, ordered by creation time. Global members (those without a contest, such as ROOT)
     * are not included.
     *
     * @param contestId The ID of the contest.
     * @return The members of the contest, ordered by creation time.
     */
    fun findAllByContestId(contestId: UUID): List<Member>

    /**
     * Finds all active members of a contest together with the global members (those without a contest, such as ROOT),
     * which can also author contest content.
     *
     * @param contestId The ID of the contest.
     * @return A list of the contest members and the global members.
     */
    fun findAllByContestIdOrContestIsNull(contestId: UUID): List<Member>

    /**
     * Finds all members by contest ID and type in the given set of types.
     *
     * @param contestId The ID of the contest.
     * @param types The set of member types to filter by.
     * @return A list of members for the given contest ID and types.
     */
    fun findAllByContestIdAndTypeIn(
        contestId: UUID,
        types: Set<Member.Type>,
    ): List<Member>
}
