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
     * Finds a member by its ID if it belongs to the contest or is ROOT, which can act in every contest.
     *
     * @param id The ID of the member.
     * @param contestId The ID of the contest.
     * @return The member if found, or null if not found.
     */
    fun findByIdAndContestIdOrRoot(
        id: UUID,
        contestId: UUID,
    ): Member?

    /**
     * Finds the ROOT member by its login.
     *
     * @param login The login of the member.
     * @return The ROOT member if found, or null if not found.
     */
    fun findRootByLogin(login: String): Member?

    /**
     * Finds a member by its login if it belongs to the contest or is ROOT, which can sign in to every contest.
     *
     * @param login The login of the member.
     * @param contestId The ID of the contest.
     * @return The member if found, or null if not found.
     */
    fun findByLoginAndContestIdOrRoot(
        login: String,
        contestId: UUID,
    ): Member?

    /**
     * Finds all members of a contest, ordered by creation time. ROOT is not included.
     *
     * @param contestId The ID of the contest.
     * @return The members of the contest, ordered by creation time.
     */
    fun findAllByContestId(contestId: UUID): List<Member>

    /**
     * Finds all active members of a contest together with ROOT, which can also author contest content.
     *
     * @param contestId The ID of the contest.
     * @return A list of the contest members and ROOT.
     */
    fun findAllByContestIdOrRoot(contestId: UUID): List<Member>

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
