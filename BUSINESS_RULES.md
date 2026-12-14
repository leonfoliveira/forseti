# Business rules

The rules Forseti enforces, with the code that owns each one. When changing behavior described here, update this file, the
tests that pin the rule, and note in the pull request that the [user guide](https://claude.ai/artifact/NAvKfcJnQqKT4NRCMCDqG2) needs updating. Paths are relative to
`applications/core/src/main/kotlin/com/forsetijudge/core/` unless stated otherwise.

## Roles

| Role | Scope | Can |
|---|---|---|
| `ROOT` | All contests (not a contest member) | Create and delete contests; everything `ADMIN` can do |
| `ADMIN` | One contest | Configure the contest, freeze/unfreeze, pause/resume, force start/end, announce, judge, print |
| `JUDGE` | One contest | Re-judge, change verdicts, answer and publish clarifications |
| `STAFF` | One contest | Handle print requests and deliver balloons |
| `AUDITOR` | One contest | Read-only: sees everything `ADMIN` sees except the contest settings and member logins; changes nothing |
| `CONTESTANT` | One contest | Submit, ask clarifications, request prints; ranked officially |
| `UNOFFICIAL_CONTESTANT` | One contest | Same as `CONTESTANT`, but has no official `rank` |
| Spectator (no session) | One contest | View leaderboard, problems and submissions, only when `isSpectatorEnabled` |

- A contest cannot have `ROOT` members (`UpdateContestService`).
- `AUDITOR` has only the auditor dashboard, session and list (`SUBMISSION_LIST_FULL`, `PRINT_REQUEST_LIST`,
  `BALLOON_LIST`) entitlements (`domain/model/Entitlement.kt`), so every write endpoint refuses it. Its dashboard (`BuildAuditorDashboardService`) and SSE room (`auditor-dashboard`) carry the admin
  data without member logins.
- Authorization for every action goes through `application/helper/ContestAuthorizer.kt` (membership, role and contest
  phase); attachment downloads/uploads through `application/helper/attachment/auth/`.

## Concurrent changes

- Every request that changes an existing entity carries the `version` it was made from: the contest update, the contest
  actions (force start/end, freeze/unfreeze, pause/resume), answering and publishing a clarification, re-judging a
  submission or changing its answer, changing a print request's status and delivering a balloon
  (`contracts/api/request/`). The service compares it with the stored version right after authorization
  (`BaseEntity.requireVersion`) and answers **409 Conflict** when they differ, so a change made from stale data is
  never applied. The contest update always bumps the contest's version, also when only its members or problems change.
- A concurrent write that JPA detects (`OptimisticLockingFailureException`) or a database constraint violation
  (`DataIntegrityViolationException`) also answers 409 instead of 500 (`GlobalExceptionHandler`). Bulk re-judge and
  deletes carry no version.
- The webapp sends the version of the data on screen and, on a 409, tells the member to reload (`useErrorHandler`).

## Contest lifecycle

- A contest runs in the half-open interval **`[startAt, endAt)`**: it has started at `startAt` and has already ended at
  `endAt` (`domain/entity/Contest.kt`; the webapp's `ContestUtil.getStatus` follows the same rule). A paused contest has
  not ended, even past `endAt` (see **Pause** below).
- `startAt` must be before `endAt` (`UpdateContestUseCase`); a contest has no maximum length.
- Only `ROOT` creates contests. Slugs are unique, match `^[a-zA-Z0-9_-]+$`, are at most 30 characters, and cannot be one
  of the reserved webapp paths (`assets`, `error`, `locales`, `public`) — see `domain/Params.kt`.
- A contest can be updated only until it ends. `startAt` can change only before the contest starts, and only to a time in
  the future.
- Only `ROOT` deletes contests, and only before they start. Deleting soft deletes only the contest and cancels the
  scheduled auto freeze (`DeleteContestService`). Members, problems, announcements and attachments are kept: they are
  only reached through the contest, so they become unreachable, and the S3 objects of committed attachments are not
  removed. Sessions of members of a deleted contest stay valid until they expire, but every contest route answers
  404 for them; only `/v1/sessions/me` and their own private SSE room, which no longer receives events, still work.
- `ROOT` is identified by its type, not by having no contest: member lookups that also accept `ROOT`
  (`MemberRepository.findByIdAndContestIdOrRoot` and similar) match `contest_id = :contestId OR type = 'ROOT'`.
- **Force start** sets `startAt = now` (only before the start). **Force end** sets `endAt = now` (only while active),
  clears a pause and cancels the scheduled auto freeze (`ForceEndContestService`).
- **Pause**: `ROOT`/`ADMIN` pause an active, not paused contest, setting `pausedAt = now` (`PauseContestService`).
  While paused, no submission, clarification or print request can be created, and contestants cannot upload code;
  answering clarifications, updating print requests and judging still work. If `endAt` passes while paused, the pause
  prevails: the contest has not ended, so it can still be updated (including `endAt`), frozen or force ended. The
  webapp shows it as `PAUSED`, with a banner on every dashboard and no countdown.
- **Resume** clears `pausedAt`; if `endAt` has passed, it sets `endAt = now`, so the contest ends when it is resumed
  (`ResumeContestService`). `autoFreezeAt` is never changed by pausing or resuming, and the penalty still counts the
  time spent paused.
- Before the start, only `ROOT`, `ADMIN`, `JUDGE` and `AUDITOR` can access the contest; contestants (official and
  unofficial) see a waiting page and spectators are refused (`requireMemberCanAccessNotStartedContest`, dashboard
  services). The waiting page listens to the `contest-waiting` SSE room, open to everyone, which streams the public
  contest on every update (`CONTEST_UPDATED`) and on force start (`CONTEST_FORCE_STARTED`); the page enters the contest
  as soon as `startAt` has passed (`WaitPage`, `ApiContestForceStartedEventListener`).
- Limits: up to 500 members, 20 problems, 100 test cases per problem; time limit 1–10,000 ms; memory limit 1–1,024 MB;
  problem letters and member logins unique within a contest (`domain/Params.kt`, `UpdateContestUseCase`).

## Freeze

- An `ADMIN` freezes manually (not after the end) or schedules `autoFreezeAt`, delivered through a delayed queue
  (`FreezeContestService`, `AutoFreezeContestService`). A new `autoFreezeAt` must be in the future, and `autoFreezeAt`
  must always be strictly before `endAt`, also when an update changes only `endAt` (`UpdateContestService`). The
  schedule is changed only after the update commits (`ContestAutoFreezeRescheduledEventListener`), so a failed update
  leaves it untouched. Freezing manually cancels a scheduled freeze. A frozen contest cannot have its freeze time
  changed.
- A scheduled freeze is skipped when the contest is already frozen, no longer has `autoFreezeAt` or has ended
  (`AutoFreezeContestService`).
- `frozen_submission` mirrors `submission` while the contest is not frozen. During the freeze:
  - new submissions are still copied, so others see them as **pending** (`JUDGING`);
  - verdict changes (autojudge, manual answer, re-judge, failure) are **not** copied, so verdicts stay hidden.
  - Freezing and unfreezing lock the contest row (`ContestRepository.findByIdForUpdate`), and services saving a verdict
    re-read the contest under a shared lock (`ContestRepository.lockForShare`) before deciding whether to copy it, so a
    verdict saved concurrently with a freeze never leaks into the frozen table.
- Contestants and spectators see the frozen leaderboard and frozen submission list; each contestant always sees their own
  submissions live. `ADMIN`, `JUDGE`, `STAFF` and `AUDITOR` see both leaderboards. The balloon queue shows live
  verdicts and goes only to `ROOT`, `ADMIN`, `STAFF` and `AUDITOR`, so it keeps filling during the freeze.
- **Unfreeze** copies every submission with `updatedAt` after `frozenAt` into the frozen table, clears `frozenAt` and
  evicts the frozen leaderboard cache (`UnfreezeContestService`). This depends on `updatedAt` being refreshed on every
  save (`domain/entity/BaseEntityListener.kt`).

## Submissions and judging

- Only contestants submit, only while the contest is active and not paused, only in a language the contest allows, for a
  problem of the contest (`CreateSubmissionService`). Languages: `C_17`, `CPP_17`, `JAVA_21`, `KOTLIN_2`, `PYTHON_312`,
  `NODE_22`.
- Status flow: `JUDGING` → `JUDGED` (with an answer) or `FAILED` (the autojudge could not judge it).
  - Any error that keeps the autojudge from judging (downloading attachments from S3, starting the sandbox, a malformed
    test case zip, a `CheckerError` or publishing the result) is re-raised after the failure metric is recorded
    (`JudgeSubmissionService`), so the worker does not delete the message (`SubmissionWorker`): it is retried and,
    after its retries (`maxReceiveCount`), reaches the failed queue and the submission becomes `FAILED`
    (`FailSubmissionService`).
  - The contest's `autoJudgeMode` decides what happens with autojudge verdicts (`Contest.isAutoJudgeRecommendation`):
    - `ENABLED`: every verdict is final;
    - `RECOMMEND_AC_WA`: `ACCEPTED` and `WRONG_ANSWER` are recommendations; the other verdicts are final;
    - `RECOMMEND_ALL`: every verdict is a recommendation;
    - `DISABLED`: submissions are not sent to the autojudge and judges set every verdict.
  - A recommendation is stored as `recommendedAnswer` while the submission stays `JUDGING` with no answer, so
    contestants, spectators and the leaderboard see it as pending. Only the `ROOT`/`ADMIN`/`JUDGE`/`AUDITOR` data
    (`SubmissionWithCodeAndExecutionsResponseDTO`) carries it. A judge confirms it by setting that answer manually (the
    webapp's check button next to the faded badge); the frozen copy mirrors `recommendedAnswer` like the other fields.
  - Every time a submission is sent to the autojudge (created or re-judged) it gets a new `judgingId`, which the
    messages carry both ways (`contracts/sqs/`). The autojudge result is accepted only while the submission is
    `JUDGING` and only for its current `judgingId`, also when it already has a recommendation, which the new result
    replaces. A late result (the submission is no longer `JUDGING`), a result of an earlier attempt or a result whose
    execution output was already saved (an SQS redelivery) is logged and skipped, so the message is consumed and
    never reaches the dead-letter queue (`JudgeSubmissionAnswerService`). A failure for a submission no longer
    `JUDGING`, or for an earlier attempt, is ignored (`FailSubmissionService`).
  - Execution outputs are saved as committed attachments, so the uncommitted attachment cleanup never deletes them.
  - While judging, the autojudge extends the visibility timeout of the SQS message every minute, so a long judging is
    not delivered to another worker (`SubmissionWorker`).
  - `JUDGE`/`ADMIN` can set an answer manually or re-judge (back to `JUDGING`, answer cleared) at any time. Both clear
    `recommendedAnswer`. A re-judge, single or in bulk, refreshes the live leaderboard cells and sends the submissions
    to the dashboards as updated before the autojudge answers.
  - New and re-judged submissions are sent to the autojudge unless `autoJudgeMode` is `DISABLED`.
  - `ROOT`/`ADMIN` can re-judge in bulk every submission of the contest matching all of the optional member,
    problem and status filters, unless `autoJudgeMode` is `DISABLED` (`ResubmitSubmissionsService`). Matching
    submissions go back to `JUDGING` with the answer and recommendation cleared, and are sent to the autojudge in SQS
    batches; outside a freeze their frozen copies are updated too.
- Answers: `ACCEPTED`, `WRONG_ANSWER`, `COMPILATION_ERROR`, `RUNTIME_ERROR`, `TIME_LIMIT_EXCEEDED`,
  `MEMORY_LIMIT_EXCEEDED`. The SQS messages are specified in `contracts/sqs/`.
- The autojudge (`applications/autojudge/autojudge/application/service/judge_submission_service.py` and
  `domain/judging.py`):
  - compiles once, with a wall time limit of 60 s (`DockerSandbox.COMPILE_TIME_LIMIT_S`); a compiler that exits
    non-zero or is killed for exceeding the limit or the container memory is `COMPILATION_ERROR`, with no test cases
    run. Any other error while compiling (such as a Docker error) fails the submission like other autojudge errors;
  - runs test cases in the order of `ls -v` / `sort -V` on their names (GNU coreutils `filevercmp`,
    `application/helper/version_sort.py`) and **stops at the first non-accepted one**;
  - stores the output of the runs as a zip with `<name>.in`, `<name>.ans`, `<name>.out`, `<name>.err` per run and a
    `summary.csv` (`application/helper/test_case_zip.py`);
  - compares output token by token, splitting on any whitespace (extra spaces, blank lines and `\r\n` are ignored;
    case matters), like the default ICPC output validator;
  - with the problem's `FLOAT` checker (`Problem.checkerType`), a token is accepted when the expected token is a
    number and the output differs by at most `floatTolerance` in absolute or relative error; other tokens are
    compared exactly. `FLOAT` requires `0 < floatTolerance <= 1`; the other checkers require it to be null
    (`UpdateContestUseCase.Command.Problem`, `domain/checker.py`);
  - with the `CUSTOM` checker, the problem's `checker` program (a `PROBLEM_CHECKER` attachment in
    `checkerLanguage`, any submission language) decides instead of the comparison. It is compiled once per
    submission in a second sandbox container and run after each run that ended OK, as `<checker> input output`
    with empty stdin (`input` is the `.in`, `output` the submission's stdout), with fixed limits of 10 s of CPU
    time and 1024 MB, whatever the problem's (`application/helper/checker_runner.py`). Exit code 42 is
    `ACCEPTED`, 43 `WRONG_ANSWER`. A checker that does not compile, exits otherwise or exceeds its limits raises
    `CheckerError`, which fails the submission like any other autojudge error.
    The two containers never run code at the same time, so a host needs memory for one sandbox only. `CUSTOM`
    requires `checker` and `checkerLanguage`; the other checkers require them to be null;
  - maps the sandbox status: OK → compare output, TLE → `TIME_LIMIT_EXCEEDED`, MLE → `MEMORY_LIMIT_EXCEEDED`, anything
    else → `RUNTIME_ERROR`;
  - enforces CPU time = problem time limit, wall time = time limit + 1 s, at most 64 processes, no network, read-only
    system (see `adapter/docker/docker_sandbox.py` and the hostile sandbox tests).
- Test case files are zips of non-empty UTF-8 `<name>.in` / `<name>.ans` pairs at the root, with no other entries,
  at most 100 pairs and 64 MiB uncompressed (`application/helper/problem/TestCasesValidator.kt`; the webapp's
  `src/util/TestCasesZipValidator.ts` checks the same rules before upload). With the `CUSTOM` checker they hold
  only `<name>.in` files. Changing a problem to or from `CUSTOM` validates its current test cases again
  (`UpdateContestService`).

## Leaderboard

Implemented in `application/helper/leaderboard/` and mirrored for live updates in
`applications/webapp/src/util/LeaderboardUtil.ts`; keep both in sync.

- Rows: members of type `CONTESTANT` and `UNOFFICIAL_CONTESTANT`.
- A problem is solved by its **first** `ACCEPTED` submission (by `createdAt`).
- Penalty of a solved problem = minutes from `startAt` to that submission (truncated) + **20 minutes per earlier
  attempt**. An attempt is a `JUDGED` submission whose answer is not `ACCEPTED` and not `COMPILATION_ERROR`; `FAILED`
  and `JUDGING` submissions are not attempts. Unsolved problems add no penalty.
- Order: more problems solved → lower total penalty → earlier last accepted minute (rows without any accepted problem
  first) → member name → member id.
- Ranking is standard competition ranking (1, 2, 2, 4); rows tie only on the first three criteria, never on name/id.
  `overallRank` covers all rows; `rank` covers only `CONTESTANT` rows and is empty for unofficial contestants.
- Cells are cached in Redis (live and frozen separately). A change to scoring rules requires flushing the `leaderboard`
  and `frozen_leaderboard` caches on deploy, or old cells keep the old penalty.
- A contest update that deletes a problem or changes a problem's letter or color evicts both caches after it commits
  (`LeaderboardInvalidatedEventListener`), and rows only count the cells of the contest's current problems
  (`LeaderboardCellBuilder.getAll`).

## Clarifications, announcements, print requests and balloons

- **Clarifications** (only when `isClarificationEnabled`): contestants ask while the contest is active and not paused,
  optionally about a problem. `JUDGE`/`ADMIN` answer once; an answered clarification can be published to everyone.
  Contestants see their own clarifications and the published ones.
- **Announcements**: created by `ADMIN`, visible to everyone in the contest.
- **Print requests** (only when `isPrintRequestEnabled`): while the contest is active and not paused, a contestant
  requests a print of **their own** `SUBMISSION_CODE` attachment: either a submission's code or a file uploaded only to
  be printed. The two are not distinguished in the database. An uncommitted attachment is committed when the request is
  created; an already committed one (a submission's code) is reused, and the same attachment may be printed more than
  once (`application/service/printrequest/CreatePrintRequestService.kt`). `STAFF`/`ADMIN` move it from `PENDING` to
  `COMPLETED` or `REFUSED`, once.
- **Balloons** (only when `isBalloonEnabled`): when a submission of a `CONTESTANT` or `UNOFFICIAL_CONTESTANT` becomes
  `JUDGED` with `ACCEPTED` and the member has no balloon for that problem yet, a balloon is added to the queue
  (`BalloonSubmissionUpdatedEventListener`). It points to the member's earliest accepted submission of the problem, so
  verdicts arriving out of order do not matter. It is created after the verdict commits, so a failure never undoes the
  verdict, and a unique index on (member, problem) keeps one balloon per member and problem. A balloon stays in the
  queue if the verdict later changes; staff decide. Enabling the setting does not create balloons for earlier
  verdicts, and disabling it stops new balloons, hides the queue and refuses listing and delivering.
  `ROOT`/`ADMIN`/`STAFF` mark a balloon as delivered, once (`DeliverBalloonService`); `AUDITOR` sees the queue
  read-only. The queue is streamed to the admin, staff and auditor dashboards (`BALLOON_CREATED`, `BALLOON_UPDATED`).
  The webapp lists pending balloons first, oldest solution first, then the delivered ones.

### Lists and pagination

- Submissions, announcements, clarifications, print requests and balloons are paginated newest first, 50 items a page
  (`Params.PAGE_SIZE`). Each dashboard holds the newest page of its lists; older pages come from the list endpoints,
  with the id of the oldest item received as the `before` cursor (ids are UUIDv7, so id order is creation order). The
  webapp loads the next page as the end of a list scrolls into view (`InfiniteScroll`), and leaves out a live (SSE)
  item older than every loaded one while older pages remain, so the cursor stays correct.
- Each list shows what the role's dashboard shows:
  - Announcements: everyone who can open the contest dashboard.
  - Clarifications: all for `ROOT`/`ADMIN`/`JUDGE`/`AUDITOR`; own and published for contestants; published for
    `STAFF` and spectators (`ListClarificationsService`).
  - Submissions: with code and executions for `ROOT`/`ADMIN`/`JUDGE`/`AUDITOR`, with code for `STAFF`, without code
    for everyone else, frozen for contestants and spectators while frozen (`ListSubmissions*Service`); contestants also
    list their own with code and live answers (`ListMemberSubmissionsService`).
  - Print requests: all for `ROOT`/`ADMIN`/`AUDITOR`/`STAFF`, own for contestants (`ListPrintRequestsService`).
  - Balloons: all for `ROOT`/`ADMIN`/`STAFF`/`AUDITOR`, none for anyone else (`ListBalloonsService`).
- Contestants list only after the contest starts; spectators only after it starts and when `isSpectatorEnabled`
  (`ContestViewerAuthorizer`).

## Attachments

- Problem statements are PDF, test cases and execution outputs zip, submission code and `CUSTOM` checker source
  `text/*` (`domain/Params.kt`).
- Statements: contestants and spectators download only after the start (spectators only when `isSpectatorEnabled`).
- Test cases, checker sources and execution outputs: never downloadable by contestants, staff or spectators. Only
  `ROOT`/`ADMIN` upload test cases and checker sources (`ProblemCheckerAuthorizationConfig`).
- `AUDITOR` downloads statements, test cases, checker sources, execution outputs and submission code at any time,
  and never uploads
  (`authorizeAuditorDownload` in each attachment authorization config).
- Submission code: a contestant downloads only their own; spectators never.
- Attachments are limited to 10 MiB, enforced by S3 itself:
  - the upload request declares the exact `size`, which the core validates (0 to 10 MiB) in `SignedUploadAttachmentUseCase`;
  - the upload URL is presigned with that `Content-Length` and the `Content-Type` (`adapter/s3/adapter/S3Bucket.kt`),
    so S3 answers 403 to an upload of any other size, without `Content-Length` (chunked), or with another content type;
    changing the headers breaks the signature;
  - as defense in depth, committing an attachment (using it in a submission, problem or print request) checks its stored size and
    rejects one whose data was never uploaded (`application/helper/attachment/AttachmentCommiter.kt`);
  - the webapp checks the same limit before uploading, for a quick error message.
- An attachment must be committed within an hour of its last update (the default upload URL expiration,
  `AWS_S3_SIGNED_UPLOAD_URL_EXPIRATION_SECONDS`, is also an hour): core refuses to commit an older one
  (`Params.ATTACHMENT_COMMIT_WINDOW_SECONDS`, `AttachmentCommiter`), so it never commits an attachment the cleanup may be
  deleting. Every day at 02:00 UTC the
  `cleanupUncommittedAttachments` Lambda function (`applications/functions/`) deletes the S3 object of every
  attachment with `is_commited = false`, `deleted_at` null and an `updated_at` more than **two hours** old
  (`UNCOMMITTED_ATTACHMENT_MAX_AGE_MS`, twice the commit window, so a commit in progress at the end of the window or a
  clock difference never loses its attachment), then soft deletes it
  (`deleted_at` and `updated_at` set, `version` incremented, only if still uncommitted), recording a Hibernate Envers
  revision (`revinfo` without member, `attachment_aud` with `revtype` 1) in the same statement. Core no longer finds a
  soft-deleted attachment (`JpaAttachmentRepositoryAdapter` filters `deletedAt IS NULL`), so it cannot be committed.
  An attachment whose object could not be deleted keeps its row and is retried the next day.

## Sessions and access

- One session per member: signing in deletes the previous one (`SignInService`, `SessionCreator`).
- Sessions last 6 hours by default and 15 minutes for `ROOT` (`SESSION_EXPIRATION_SECONDS`,
  `SESSION_ROOT_EXPIRATION_SECONDS`).
- `ROOT` signs in with the password from the secret vault, compared in constant time (`SignInService`); other members
  with their hashed password. A contest member cannot use the root login (`UpdateContestService`).
- Removing a member from a contest deletes their session (`UpdateContestService`); a session whose member no longer
  exists answers 401 and clears the session and CSRF cookies (`AuthenticationFilter`).
- Changing a member's type or name rewrites their session in place, keeping its id, CSRF token and expiration, so their
  permissions change on their next request without signing in again (`UpdateContestService`, `SessionUpdater`).
- For non-`ROOT` sessions, the request IP must be inside one of the contest's `ipCIDRs` (when any are set) and equal to
  the member's fixed `ip` (when set) (`api/http/middleware/AuthenticationFilter.kt`). The rules apply to the HTTP and
  SSE routes of the contest alike. `ipCIDRs` and member IPs may be IPv4 or IPv6; an address matches only blocks of its
  own family, and two notations of the same address (such as `2001:db8::1` and `2001:0db8:0:0:0:0:0:1`) are equal
  (`util/IpAddressUtil.kt`).
- The request IP is the remote address or, behind `TRUSTED_PROXY_COUNT` proxies (2 in production: CloudFront, then the
  load balancer), the `X-Forwarded-For` entry at that position counting from the right, the one the first proxy added;
  entries the client sent are ignored. When the IP cannot be determined, requests are refused wherever an IP rule
  applies.

## Time and live updates

- The webapp decides contest phases (waiting page, countdowns, contest status) with the server clock: core sends its
  time in the `X-Server-Time` header of every response (`ServerTimeFilter`), and the webapp keeps the offset to the
  local clock (`src/util/ServerClock.ts`), so a wrong local clock does not open or close the contest at the wrong time.
- SSE events have unique ids (`<epoch millis>-<uuid>`). On reconnection the browser sends the last id it received and
  core replays the room's events from that millisecond on, except that event, which the browser already has
  (`SSEHelper`). Replay events are kept in Redis with a time to live (`SSERedisCacheStore`).

## Known gaps

Behavior that differs from the intended rule; fix the code and move the item to the right section. None are known.
