package com.forsetijudge.core.adapter.jpa

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.util.DateTimeUtil
import org.springframework.data.jpa.repository.Query
import org.springframework.stereotype.Repository
import java.util.UUID

interface JpaMemberRepository : JpaBaseRepository<Member> {
    @Query("SELECT m FROM Member m WHERE m.id = ?1 AND m.contest.id = ?2 AND m.deletedAt IS NULL")
    fun findByIdAndContestId(
        id: UUID,
        contestId: UUID,
    ): Member?

    @Query(
        "SELECT m FROM Member m " +
            "WHERE m.id = ?1 AND (fk(m.contest) IS NULL OR fk(m.contest) = ?2) AND m.deletedAt IS NULL",
    )
    fun findByIdAndContestIdOrContestIsNull(
        id: UUID,
        contestId: UUID,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.login = ?1 AND m.contest IS NULL AND m.deletedAt IS NULL")
    fun findByLoginAndContestIsNull(login: String): Member?

    @Query(
        "SELECT m FROM Member m " +
            "WHERE m.login = ?1 AND (fk(m.contest) IS NULL OR fk(m.contest) = ?2) AND m.deletedAt IS NULL",
    )
    fun findByLoginAndContestIdOrContestIsNull(
        login: String,
        contestId: UUID,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.contest.id = ?1 AND m.deletedAt IS NULL ORDER BY m.createdAt ASC")
    fun findAllByContestId(contestId: UUID): List<Member>

    @Query(
        "SELECT m FROM Member m " +
            "WHERE (fk(m.contest) IS NULL OR fk(m.contest) = ?1) AND m.deletedAt IS NULL",
    )
    fun findAllByContestIdOrContestIsNull(contestId: UUID): List<Member>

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

    override fun findByIdAndContestIdOrContestIsNull(
        id: UUID,
        contestId: UUID,
    ): Member? = jpaMemberRepository.findByIdAndContestIdOrContestIsNull(id, contestId)

    override fun findByLoginAndContestIsNull(login: String): Member? = jpaMemberRepository.findByLoginAndContestIsNull(login)

    override fun findByLoginAndContestIdOrContestIsNull(
        login: String,
        contestId: UUID,
    ): Member? = jpaMemberRepository.findByLoginAndContestIdOrContestIsNull(login, contestId)

    override fun findAllByContestId(contestId: UUID): List<Member> = jpaMemberRepository.findAllByContestId(contestId)

    override fun findAllByContestIdOrContestIsNull(contestId: UUID): List<Member> =
        jpaMemberRepository.findAllByContestIdOrContestIsNull(contestId)

    override fun findAllByContestIdAndTypeIn(
        contestId: UUID,
        types: Set<Member.Type>,
    ): List<Member> = jpaMemberRepository.findAllByContestIdAndTypeIn(contestId, types)
}
