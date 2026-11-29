package com.forsetijudge.core.application.helper.leaderboard

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.model.Leaderboard
import com.forsetijudge.core.factory.MockEntityFactory
import com.forsetijudge.core.factory.MockModelFactory
import com.forsetijudge.core.port.output.repository.FrozenSubmissionRepository
import com.forsetijudge.core.port.output.repository.MemberRepository
import com.forsetijudge.core.port.output.repository.SubmissionRepository
import java.time.OffsetDateTime
import java.util.UUID
import org.junit.jupiter.api.Assertions.assertEquals
import org.junit.jupiter.params.ParameterizedTest
import org.junit.jupiter.params.provider.ValueSource
import org.mockito.kotlin.any
import org.mockito.kotlin.mock
import org.mockito.kotlin.whenever

class LeaderboardBuilderTest {
    private val memberRepository = mock<MemberRepository>()
    private val submissionRepository = mock<SubmissionRepository>()
    private val frozenSubmissionRepository = mock<FrozenSubmissionRepository>()
    private val leaderboardRowBuilder = mock<LeaderboardRowBuilder>()

    private val leaderboardBuilder =
        LeaderboardBuilder(
            memberRepository,
            submissionRepository,
            frozenSubmissionRepository,
            leaderboardRowBuilder,
        )

    @ParameterizedTest
    @ValueSource(booleans = [true, false])
    fun `should build leaderboard for contest`(isFrozen: Boolean) {
        val now = OffsetDateTime.now()

        val contest = MockEntityFactory.contest(startAt = now.minusHours(3))
        val problem = MockEntityFactory.problem(contest = contest)
        contest.problems = listOf(problem)

        val member1 = MockEntityFactory.member(contest = contest, name = "E") // Worst score
        val member2 = MockEntityFactory.member(contest = contest, name = "D") // Worst penalty
        val member3 = MockEntityFactory.member(contest = contest, name = "C") // Worst lastAcceptedAt
        val member4 = MockEntityFactory.member(contest = contest, name = "B") // Worst name
        val member5 =
            MockEntityFactory.member(
                contest = contest,
                id = UUID.fromString("00000000-0000-0000-0000-000000000002"),
                name = "A",
            ) // Worst id
        val member6 =
            MockEntityFactory.member(
                contest = contest,
                id = UUID.fromString("00000000-0000-0000-0000-000000000001"),
                name = "A",
            )

        val cell3 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(1))
        val cell4 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))
        val cell5 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))
        val cell6 = MockModelFactory.leaderboardCell(acceptedAt = now.minusHours(2))

        val row1 = buildRow(member1, 0, 0, emptyList())
        val row2 = buildRow(member2, 1, 10, emptyList())
        val row3 = buildRow(member3, 1, 1, listOf(cell3))
        val row4 = buildRow(member4, 1, 1, listOf(cell4))
        val row5 = buildRow(member5, 1, 1, listOf(cell5))
        val row6 = buildRow(member6, 1, 1, listOf(cell6))

        whenever(
            memberRepository.findAllByContestIdAndTypeIn(
                contest.id,
                setOf(
                    Member.Type.CONTESTANT,
                    Member.Type.UNOFFICIAL_CONTESTANT,
                ),
            ),
        ).thenReturn(listOf(member1, member2, member3, member4, member5, member6))

        whenever(
            submissionRepository.findByContestIdAndStatus(any(), any()),
        ).thenReturn(emptyList())

        whenever(
            frozenSubmissionRepository.findByContestIdAndStatus(any(), any()),
        ).thenReturn(emptyList())

        whenever(leaderboardRowBuilder.build(contest, member1, emptyList())).thenReturn(row1)
        whenever(leaderboardRowBuilder.build(contest, member2, emptyList())).thenReturn(row2)
        whenever(leaderboardRowBuilder.build(contest, member3, emptyList())).thenReturn(row3)
        whenever(leaderboardRowBuilder.build(contest, member4, emptyList())).thenReturn(row4)
        whenever(leaderboardRowBuilder.build(contest, member5, emptyList())).thenReturn(row5)
        whenever(leaderboardRowBuilder.build(contest, member6, emptyList())).thenReturn(row6)

        val leaderboard = leaderboardBuilder.build(contest, isFrozen)

        assertEquals(
            Leaderboard(
                contestId = contest.id,
                contestStartAt = contest.startAt,
                isFrozen = isFrozen,
                rows = listOf(row6, row5, row4, row3, row2, row1),
            ),
            leaderboard,
        )
    }

    private fun buildRow(
        member: Member,
        score: Int,
        penalty: Int,
        cells: List<Leaderboard.Cell>,
    ) = MockModelFactory
        .leaderboardRow(
            memberId = member.id,
            score = score,
            penalty = penalty,
            cells = cells,
        ).copy(
            memberName = member.name,
            memberType = member.type,
        )
}
