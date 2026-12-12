package com.forsetijudge.core.application.helper

import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.exception.ForbiddenException
import com.forsetijudge.core.domain.exception.InternalServerException
import com.forsetijudge.core.factory.MockEntityFactory
import org.junit.jupiter.api.Assertions.assertThrows
import org.junit.jupiter.api.Nested
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.assertDoesNotThrow
import java.time.OffsetDateTime

class ContestAuthorizerTest {
    @Nested
    inner class RequireContestNotStarted {
        @Test
        fun `requireContestNotStarted should throw ForbiddenException if contest has started`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest).requireContestNotStarted(now = OffsetDateTime.now()).throwIfErrors()
            }
        }

        @Test
        fun `requireContestNotStarted should not throw ForbiddenException if contest has not started`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().plusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(2),
                )

            assertDoesNotThrow {
                ContestAuthorizer(contest).requireContestNotStarted(now = OffsetDateTime.now()).throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireContestStarted {
        @Test
        fun `requireContestStarted should throw ForbiddenException if contest has not started`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().plusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(2),
                )

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest).requireContestStarted(now = OffsetDateTime.now()).throwIfErrors()
            }
        }

        @Test
        fun `requireContestStarted should not throw ForbiddenException if contest has started`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )

            assertDoesNotThrow {
                ContestAuthorizer(contest).requireContestStarted(now = OffsetDateTime.now()).throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireContestNotEnded {
        @Test
        fun `requireContestNotEnded should throw ForbiddenException if contest has ended`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(2),
                    endAt = OffsetDateTime.now().minusMinutes(1),
                )

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest).requireContestNotEnded(now = OffsetDateTime.now()).throwIfErrors()
            }
        }

        @Test
        fun `requireContestNotEnded should not throw ForbiddenException if contest has not ended`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )

            assertDoesNotThrow {
                ContestAuthorizer(contest).requireContestNotEnded(now = OffsetDateTime.now()).throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireContestActive {
        @Test
        fun `requireContestActive should throw ForbiddenException if contest is not active`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(2),
                    endAt = OffsetDateTime.now().minusMinutes(1),
                )

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest).requireContestActive(now = OffsetDateTime.now()).throwIfErrors()
            }
        }

        @Test
        fun `requireContestActive should not throw ForbiddenException if contest is active`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )

            assertDoesNotThrow {
                ContestAuthorizer(contest).requireContestActive(now = OffsetDateTime.now()).throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireContestNotPaused {
        @Test
        fun `requireContestNotPaused should throw ForbiddenException if contest is paused`() {
            val contest = MockEntityFactory.contest(pausedAt = OffsetDateTime.now())

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest).requireContestNotPaused().throwIfErrors()
            }
        }

        @Test
        fun `requireContestNotPaused should not throw ForbiddenException if contest is not paused`() {
            val contest = MockEntityFactory.contest()

            assertDoesNotThrow {
                ContestAuthorizer(contest).requireContestNotPaused().throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireMemberToBelong {
        @Test
        fun `requireMemberToBelong should throw InternalServerException if member is null`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )

            assertThrows(InternalServerException::class.java) {
                ContestAuthorizer(contest, null).requireMemberToBelong().throwIfErrors()
            }
        }

        @Test
        fun `requireMemberToBelong should throw ForbiddenException if member does not belong to contest`() {
            val contest1 =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )
            val contest2 =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )
            val member = MockEntityFactory.member(contest = contest2)

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest1, member).requireMemberToBelong().throwIfErrors()
            }
        }

        @Test
        fun `requireMemberToBelong should not throw ForbiddenException if member belongs to contest`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )
            val member = MockEntityFactory.member(contest = contest)

            assertDoesNotThrow {
                ContestAuthorizer(contest, member).requireMemberToBelong().throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireMemberType {
        @Test
        fun `requireMemberType should throw ForbiddenException if member type is not allowed`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )
            val member = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest, member)
                    .requireMemberType(Member.Type.ADMIN, Member.Type.JUDGE)
                    .throwIfErrors()
            }
        }

        @Test
        fun `requireMemberType should not throw ForbiddenException if member type is allowed`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().minusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(1),
                )
            val member = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)

            assertDoesNotThrow {
                ContestAuthorizer(contest, member)
                    .requireMemberType(Member.Type.ADMIN, Member.Type.JUDGE)
                    .throwIfErrors()
            }
        }
    }

    @Nested
    inner class RequireMemberCanAccessNotStartedContest {
        @Test
        fun `requireMemberCanAccessNotStartedContest should throw InternalServerException if member is null`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().plusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(2),
                )

            assertThrows(InternalServerException::class.java) {
                ContestAuthorizer(contest, null).requireMemberCanAccessNotStartedContest().throwIfErrors()
            }
        }

        @Test
        fun `requireMemberCanAccessNotStartedContest should throw ForbiddenException if member type is not allowed`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().plusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(2),
                )
            val member = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)

            assertThrows(ForbiddenException::class.java) {
                ContestAuthorizer(contest, member).requireMemberCanAccessNotStartedContest().throwIfErrors()
            }
        }

        @Test
        fun `requireMemberCanAccessNotStartedContest should not throw ForbiddenException if member type is allowed`() {
            val contest =
                MockEntityFactory.contest(
                    startAt = OffsetDateTime.now().plusMinutes(1),
                    endAt = OffsetDateTime.now().plusMinutes(2),
                )
            val member = MockEntityFactory.member(contest = contest, type = Member.Type.ADMIN)

            assertDoesNotThrow {
                ContestAuthorizer(contest, member).requireMemberCanAccessNotStartedContest().throwIfErrors()
            }
        }
    }

    @Test
    fun `should chain authorization checks using or`() {
        val contest =
            MockEntityFactory.contest(
                startAt = OffsetDateTime.now().plusMinutes(1),
                endAt = OffsetDateTime.now().plusMinutes(2),
            )
        val member = MockEntityFactory.member(contest = contest, type = Member.Type.CONTESTANT)

        assertThrows(ForbiddenException::class.java) {
            ContestAuthorizer(contest, member)
                .or({ it.requireMemberCanAccessNotStartedContest() }, { it.requireContestStarted(now = OffsetDateTime.now()) })
                .throwIfErrors()
        }
    }
}
