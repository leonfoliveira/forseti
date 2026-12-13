package com.forsetijudge.core.domain.entity

import com.forsetijudge.core.util.IdGenerator
import jakarta.persistence.Column
import jakarta.persistence.Embeddable
import jakarta.persistence.Embedded
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Table
import org.hibernate.annotations.SQLRestriction
import org.hibernate.envers.Audited
import java.time.OffsetDateTime
import java.util.UUID

@Entity
@Table(name = "contest")
@Audited(withModifiedFlag = true)
@SQLRestriction("deleted_at IS NULL")
class Contest(
    id: UUID = IdGenerator.getUUID(),
    createdAt: OffsetDateTime = OffsetDateTime.now(),
    updatedAt: OffsetDateTime = OffsetDateTime.now(),
    deletedAt: OffsetDateTime? = null,
    version: Long = 1L,
    /**
     * A unique identifier for the contest, typically a slug that is used in URLs.
     */
    @Column(nullable = false, unique = true)
    var slug: String,
    /**
     * The title of the contest, which is displayed to participants.
     */
    @Column(nullable = false)
    var title: String,
    /**
     * The languages that are allowed for submissions in this contest.
     */
    @Column(name = "languages")
    @Enumerated(EnumType.STRING)
    var languages: List<Submission.Language>,
    /**
     * The start time of the contest.
     */
    @Column(name = "start_at", nullable = false)
    var startAt: OffsetDateTime,
    /**
     * The end time of the contest.
     */
    @Column(name = "end_at", nullable = false)
    var endAt: OffsetDateTime,
    /**
     * The time when the contest will automatically freeze, hiding submissions updates.
     */
    @Column(name = "auto_freeze_at")
    var autoFreezeAt: OffsetDateTime? = null,
    /**
     * The time when the contest was frozen.
     */
    @Column(name = "frozen_at", nullable = false)
    var frozenAt: OffsetDateTime? = null,
    /**
     * The time when the contest was paused. While paused, nothing can be created and the contest does not end.
     */
    @Column(name = "paused_at")
    var pausedAt: OffsetDateTime? = null,
    /**
     * The IP CIDRs that are allowed to access the contest.
     */
    @Column(name = "ip_cidrs", nullable = false)
    @Audited(modifiedColumnName = "ip_cidrs_mod")
    var ipCIDRs: List<String> = mutableListOf(),
    /**
     * The settings for the contest, which include various configuration options.
     */
    @Embedded
    @Audited(withModifiedFlag = false)
    var settings: Settings = Settings(),
) : BaseEntity(id, createdAt, updatedAt, deletedAt, version) {
    @Embeddable
    data class Settings(
        // How the autojudge evaluates submissions: final verdicts, recommendations for judges, or not at all.
        @Column(name = "auto_judge_mode", nullable = false)
        @Enumerated(EnumType.STRING)
        var autoJudgeMode: AutoJudgeMode = AutoJudgeMode.ENABLED,
        // Whether members can ask for clarifications during the contest.
        @Column(name = "is_clarification_enabled", nullable = false)
        var isClarificationEnabled: Boolean = true,
        // Whether members can request a printout of a submission code.
        @Column(name = "is_print_request_enabled", nullable = false)
        var isPrintRequestEnabled: Boolean = true,
        // Whether staff get a balloon queue with one balloon for each problem a contestant solves.
        @Column(name = "is_balloon_enabled", nullable = false)
        var isBalloonEnabled: Boolean = true,
        // Whether spectators are allowed to view the contest and its problems without logging in.
        @Column(name = "is_spectator_enabled", nullable = false)
        var isSpectatorEnabled: Boolean = true,
    )

    enum class AutoJudgeMode {
        /**
         * Every autojudge verdict is final.
         */
        ENABLED,

        /**
         * ACCEPTED and WRONG_ANSWER verdicts are recommendations a judge must confirm; the others are final.
         */
        RECOMMEND_AC_WA,

        /**
         * Every autojudge verdict is a recommendation a judge must confirm.
         */
        RECOMMEND_ALL,

        /**
         * Submissions are not sent to the autojudge; judges set every verdict.
         */
        DISABLED,
    }

    /**
     * Whether submissions are sent to the autojudge.
     */
    fun isAutoJudgeEnabled(): Boolean = settings.autoJudgeMode != AutoJudgeMode.DISABLED

    /**
     * Whether an autojudge verdict is only a recommendation that a judge must confirm, instead of final.
     */
    fun isAutoJudgeRecommendation(answer: Submission.Answer): Boolean =
        when (settings.autoJudgeMode) {
            AutoJudgeMode.ENABLED, AutoJudgeMode.DISABLED -> false
            AutoJudgeMode.RECOMMEND_AC_WA -> answer == Submission.Answer.ACCEPTED || answer == Submission.Answer.WRONG_ANSWER
            AutoJudgeMode.RECOMMEND_ALL -> true
        }

    fun hasLanguage(language: Submission.Language): Boolean = languages.contains(language)

    fun hasStarted(now: OffsetDateTime): Boolean = !startAt.isAfter(now)

    // A paused contest has not ended, even past endAt: the pause prevails until it is resumed
    fun hasEnded(now: OffsetDateTime): Boolean = !isPaused() && !endAt.isAfter(now)

    fun isPaused(): Boolean = pausedAt != null

    // The contest runs in [startAt, endAt): at endAt it has already ended
    fun isActive(now: OffsetDateTime): Boolean = hasStarted(now) && !hasEnded(now)

    fun isFrozen(now: OffsetDateTime): Boolean {
        val currentFrozenAt = frozenAt
        return currentFrozenAt != null && !currentFrozenAt.isAfter(now)
    }
}
