package com.forsetijudge.core.domain.model.dashboard

import com.forsetijudge.core.domain.entity.Announcement
import com.forsetijudge.core.domain.entity.Balloon
import com.forsetijudge.core.domain.entity.Clarification
import com.forsetijudge.core.domain.entity.Contest
import com.forsetijudge.core.domain.entity.Execution
import com.forsetijudge.core.domain.entity.Member
import com.forsetijudge.core.domain.entity.PrintRequest
import com.forsetijudge.core.domain.entity.Problem
import com.forsetijudge.core.domain.entity.Submission
import com.forsetijudge.core.domain.model.Leaderboard

/**
 * Represents the data to be displayed on the auditor dashboard of a contest.
 *
 * @property contest The contest for which the dashboard is being displayed.
 * @property frozenLeaderboard The frozen leaderboard of the contest.
 * @property leaderboard The current leaderboard of the contest.
 * @property members The members of the contest plus ROOT, which can author contest content.
 * @property problems The list of problems in the contest.
 * @property submissions The list of submissions in the contest.
 * @property executions The executions of the submissions.
 * @property announcements The list of announcements related to the contest.
 * @property clarifications The list of clarifications related to the contest.
 * @property printRequests The list of print requests related to the contest.
 * @property balloons The newest balloons of the queue, empty when the balloon queue is disabled.
 */
data class AuditorDashboard(
    val contest: Contest,
    val frozenLeaderboard: Leaderboard,
    val leaderboard: Leaderboard,
    val members: List<Member>,
    val problems: List<Problem>,
    val submissions: List<Submission>,
    val executions: List<Execution>,
    val announcements: List<Announcement>,
    val clarifications: List<Clarification>,
    val printRequests: List<PrintRequest>,
    val balloons: List<Balloon>,
)
