package com.forsetijudge.core.infrastructure.jpa

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.port.output.repository.MemberRepository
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
        "SELECT m FROM Member m LEFT JOIN m.contest c " +
            "WHERE m.id = ?1 AND (c IS NULL OR c.id = ?2) AND m.deletedAt IS NULL",
    )
    fun findByIdAndContestIdOrContestIsNull(
        id: UUID,
        contestId: UUID,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.login = ?1 AND m.contest IS NULL AND m.deletedAt IS NULL")
    fun findByLoginAndContestIsNull(login: String): Member?

    @Query(
        "SELECT m FROM Member m LEFT JOIN m.contest c " +
            "WHERE m.login = ?1 AND (c IS NULL OR c.id = ?2) AND m.deletedAt IS NULL",
    )
    fun findByLoginAndContestIdOrContestIsNull(
        login: String,
        contestId: UUID,
    ): Member?

    @Query("SELECT m FROM Member m WHERE m.contest.id = ?1 AND m.type IN ?2 AND m.deletedAt IS NULL")
    fun findAllByContestIdAndTypeIn(
        contestId: UUID,
        types: Set<Member.Type>,
    ): List<Member>
}

@Repository
class JpaMemberRepositoryAdapter(
    private val jpaMemberRepository: JpaMemberRepository,
) : JpaBaseRepositoryAdapter<Member>(jpaMemberRepository),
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

    override fun findAllByContestIdAndTypeIn(
        contestId: UUID,
        types: Set<Member.Type>,
    ): List<Member> = jpaMemberRepository.findAllByContestIdAndTypeIn(contestId, types)
}
