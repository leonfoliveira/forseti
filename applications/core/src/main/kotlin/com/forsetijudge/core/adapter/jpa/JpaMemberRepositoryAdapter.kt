package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaMemberRepository : JpaBaseRepository<Member> {
    // The OR ROOT queries compare fk(m.contest) because m.contest.id joins contest, which drops ROOT (no contest)
    @Query("SELECT m FROM Member m WHERE m.id = ?1 AND m.contest.id = ?2 AND m.deletedAt IS NULL")
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.id = ?1 AND (fk(m.contest) = ?2 OR m.type = ?3) AND m.deletedAt IS NULL")
    fun findByIdAndContestIdOrType(
        id: UUID,
        contestId: UUID,
        type: Member.Type,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.login = ?1 AND m.type = ?2 AND m.deletedAt IS NULL")
    fun findByLoginAndType(
        login: String,
        type: Member.Type,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.login = ?1 AND (fk(m.contest) = ?2 OR m.type = ?3) AND m.deletedAt IS NULL")
    fun findByLoginAndContestIdOrType(
        login: String,
        contestId: UUID,
        type: Member.Type,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.contest.id = ?1 AND m.deletedAt IS NULL ORDER BY m.createdAt ASC")
    fun findAllByContestId(contestId: UUID): List<Member>

    @Query("SELECT m FROM Member m WHERE (fk(m.contest) = ?1 OR m.type = ?2) AND m.deletedAt IS NULL")
    fun findAllByContestIdOrType(
        contestId: UUID,
        type: Member.Type,
    ): List<Member>

    @Query("SELECT m FROM Member m WHERE m.contest.id = ?1 AND m.type IN ?2 AND m.deletedAt IS NULL")
    fun findAllByContestIdAndTypeIn(
        contestId: UUID,
        types: Set<Member.Type>,
    ): List<Member>
}

@Repository
class JpaMemberRepositoryAdapter(
    private val jpaMemberRepository: JpaMemberRepository,
    dateTimeUtil: DateTimeUtil,
) : JpaBaseRepositoryAdapter<Member>(jpaMemberRepository, dateTimeUtil),
    MemberRepository {
    override fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Member? = jpaMemberRepository.findByIdAndContestId(id, contestId)

    override fun findByIdAndContestIdOrRoot(
        id: UUID,
        contestId: UUID,
    ): Member? = jpaMemberRepository.findByIdAndContestIdOrType(id, contestId, Member.Type.ROOT)

    override fun findRootByLogin(login: String): Member? = jpaMemberRepository.findByLoginAndType(login, Member.Type.ROOT)

    override fun findByLoginAndContestIdOrRoot(
        login: String,
        contestId: UUID,
    ): Member? = jpaMemberRepository.findByLoginAndContestIdOrType(login, contestId, Member.Type.ROOT)

    override fun findAllByContestId(contestId: UUID): List<Member> = jpaMemberRepository.findAllByContestId(contestId)

    override fun findAllByContestIdOrRoot(contestId: UUID): List<Member> =
        jpaMemberRepository.findAllByContestIdOrType(contestId, Member.Type.ROOT)

    override fun findAllByContestIdAndTypeIn(
        contestId: UUID,
        types: Set<Member.Type>,
    ): List<Member> = jpaMemberRepository.findAllByContestIdAndTypeIn(contestId, types)
}
