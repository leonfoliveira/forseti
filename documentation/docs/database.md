# Database Overview

Forseti uses a PostgreSQL database to store its core data. The database schema is designed to support the platform's microservices architecture, ensuring data integrity, scalability, and efficient querying. The key tables and their relationships are described below.

The versioned SQL migrations in `applications/core/src/main/resources/migration/`
are the authoritative schema. The old diagram in `docs/img/database.jpg` is
historical and does not include all current fields or tables.

## Key Tables

### contest

- `id`: A unique UUIDv7 identifying the contest.
- `created_at`: The timestamp when the contest was created.
- `updated_at`: The timestamp when the contest was last updated.
- `deleted_at`: The timestamp when the contest was deleted, if applicable.
- `version`: The version number of the contest record, used for optimistic locking.
- `slug`: The URL-friendly identifier for the contest, unique among contests that are not deleted.
- `title`: The title of the contest.
- `languages`: The programming languages supported in the contest (e.g., PYTHON_312, CPP_17, JAVA_21, NODE_22).
- `start_at`: The timestamp when the contest is scheduled to start.
- `end_at`: The timestamp when the contest is scheduled to end.
- `auto_freeze_at`: The timestamp when the contest is scheduled to automatically freeze, if applicable.
- `frozen_at`: The timestamp when the contest was frozen, if applicable.
- `unfrozen_at`: A nullable schema column not currently mapped by the contest entity.
- `ip_cidrs`: The IP CIDRs allowed to access the contest.
- `is_auto_judge_enabled`, `is_clarification_enabled`, `is_print_request_enabled`, `is_spectator_enabled`: Contest feature settings.

### member

- `id`: A unique UUIDv7 identifying the member.
- `created_at`: The timestamp when the member was created.
- `updated_at`: The timestamp when the member was last updated.
- `deleted_at`: The timestamp when the member was deleted, if applicable.
- `version`: The version number of the member record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the member is associated with, if applicable.
- `type`: The role of the member within the contest (e.g., ROOT, ADMIN, JUDGE, CONTESTANT).
- `name`: The name of the member.
- `login`: The login username of the member, unique within its contest among members that are not deleted.
- `password`: The hashed password of the member.
- `ip`: An optional IP address restriction.

### attachment

- `id`: A unique UUIDv7 identifying the attachment.
- `created_at`: The timestamp when the attachment was created.
- `updated_at`: The timestamp when the attachment was last updated.
- `deleted_at`: The timestamp when the attachment was deleted, if applicable.
- `version`: The version number of the attachment record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the attachment is associated with.
- `member_id`: The UUIDv7 of the member that uploaded the attachment, if applicable.
- `filename`: The name of the attachment file.
- `content_type`: The MIME type of the attachment file.
- `context`: The context in which the attachment is used (e.g., PROBLEM_DESCRIPTION, PROBLEM_TEST_CASES, PROBLEM_CHECKER, SUBMISSION_CODE, EXECUTION_OUTPUT).
- `is_commited`: A boolean indicating whether the attachment has been committed or is dangling.

### problem

- `id`: A unique UUIDv7 identifying the problem.
- `created_at`: The timestamp when the problem was created.
- `updated_at`: The timestamp when the problem was last updated.
- `deleted_at`: The timestamp when the problem was deleted, if applicable.
- `version`: The version number of the problem record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the problem is associated with.
- `letter`: The letter identifier of the problem within the contest.
- `color`: The hexadecimal color code associated with the problem.
- `title`: The title of the problem.
- `description_id`: The UUIDv7 of the description attachment associated with the problem.
- `time_limit_ms`: The time limit for the problem in milliseconds.
- `memory_limit_mb`: The memory limit for the problem in megabytes.
- `test_cases_id`: The UUIDv7 of the test cases attachment associated with the problem.
- `checker_type`: How outputs are judged: `TOKENS` (whitespace-separated tokens must be equal), `FLOAT` (numbers may differ by `float_tolerance`) or `CUSTOM` (the program in `checker_id` decides).
- `float_tolerance`: The absolute or relative error accepted by the `FLOAT` checker; null for the other checkers.
- `checker_id`: The UUIDv7 of the source code attachment of the `CUSTOM` checker; null for the other checkers.
- `checker_language`: The language of the `CUSTOM` checker (a submission language); null for the other checkers.

### submission

- `id`: A unique UUIDv7 identifying the submission.
- `created_at`: The timestamp when the submission was created.
- `updated_at`: The timestamp when the submission was last updated.
- `deleted_at`: The timestamp when the submission was deleted, if applicable.
- `version`: The version number of the submission record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the submission belongs to (the problem's contest, stored so contest queries do not join `problem`).
- `member_id`: The UUIDv7 of the member who made the submission.
- `problem_id`: The UUIDv7 of the problem the submission is for.
- `language`: The programming language of the submission (e.g., PYTHON_312, CPP_17, JAVA_21, NODE_22).
- `status`: The status of the submission (e.g., JUDGING, JUDGED, FAILED).
- `answer`: The answer or result of the submission (e.g., ACCEPTED, WRONG_ANSWER, TIME_LIMIT_EXCEEDED, MEMORY_LIMIT_EXCEEDED, RUNTIME_ERROR, COMPILATION_ERROR).
- `code_id`: The UUIDv7 of the code attachment associated with the submission.

### frozen_submission

The same fields as `submission`, but representing a frozen snapshot of the submission at a specific point in time.

### execution

- `id`: A unique UUIDv7 identifying the execution.
- `created_at`: The timestamp when the execution was created.
- `updated_at`: The timestamp when the execution was last updated.
- `deleted_at`: The timestamp when the execution was deleted, if applicable.
- `version`: The version number of the execution record, used for optimistic locking.
- `submission_id`: The UUIDv7 of the submission the execution is associated with.
- `answer`: The answer or result of the execution (e.g., ACCEPTED, WRONG_ANSWER, TIME_LIMIT_EXCEEDED, MEMORY_LIMIT_EXCEEDED, RUNTIME_ERROR, COMPILATION_ERROR).
- `total_test_cases`: The total number of test cases for the execution.
- `accepted_test_cases`: The number of accepted test cases for the execution.
- `max_cpu_time_ms`: The maximum CPU time used by the execution in milliseconds.
- `max_clock_time_ms`: The maximum clock time used by the execution in milliseconds.
- `max_peak_memory_kb`: The maximum peak memory used by the execution in kilobytes.
- `output_id`: The UUIDv7 of the output attachment (a zip with each test case run) associated with the execution.

### announcement

- `id`: A unique UUIDv7 identifying the announcement.
- `created_at`: The timestamp when the announcement was created.
- `updated_at`: The timestamp when the announcement was last updated.
- `deleted_at`: The timestamp when the announcement was deleted, if applicable.
- `version`: The version number of the announcement record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the announcement is associated with.
- `member_id`: The UUIDv7 of the member who created the announcement.
- `text`: The text content of the announcement.

### clarification

- `id`: A unique UUIDv7 identifying the clarification.
- `created_at`: The timestamp when the clarification was created.
- `updated_at`: The timestamp when the clarification was last updated.
- `deleted_at`: The timestamp when the clarification was deleted, if applicable.
- `version`: The version number of the clarification record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the clarification is associated with.
- `problem_id`: The UUIDv7 of the problem the clarification is related to, if applicable.
- `question_member_id`: The UUIDv7 of the member who asked the clarification question.
- `question_text`: The text content of the clarification question.
- `answer_member_id`: The UUIDv7 of the member who provided the answer to the clarification, if applicable.
- `answer_text`: The text content of the answer to the clarification, if applicable.
- `answer_created_at`: The timestamp when the answer to the clarification was created, if applicable.
- `is_public`: A boolean indicating whether the clarification is public.

### print_request

- `id`: A unique UUIDv7 identifying the print request.
- `created_at`: The timestamp when the print request was created.
- `updated_at`: The timestamp when the print request was last updated.
- `deleted_at`: The timestamp when the print request was deleted, if applicable.
- `version`: The version number of the print request record, used for optimistic locking.
- `contest_id`: The UUIDv7 of the contest the print request belongs to.
- `member_id`: The UUIDv7 of the contestant who requested the print.
- `attachment_id`: The UUIDv7 of the `SUBMISSION_CODE` attachment to print: either a submission's code or a file uploaded only to be printed.
- `status`: The current status of the print request.

## Contest consistency

Several tables store `contest_id` next to a reference that already implies it,
so contest-scoped queries filter one table instead of joining. Composite
foreign keys keep the copy correct: `member`, `attachment` and `problem` each
have a unique `(id, contest_id)` constraint, and children reference that pair.

| Table | References checked against the row's `contest_id` |
| --- | --- |
| `problem` | `description_id`, `test_cases_id` (attachment) |
| `submission`, `frozen_submission` | `member_id`, `problem_id`, `code_id` (attachment) |
| `clarification` | `problem_id`, `question_member_id` |
| `print_request` | `member_id`, `attachment_id` |

References that may point to the contest-less `ROOT` member
(`announcement.member_id`, `clarification.answer_member_id`) and
`attachment.member_id` keep a plain foreign key.

## Audit Tables

Most domain tables have an Envers audit table that tracks revisions. Audit
tables include the revision number (`rev`), revision type (`revtype`), and,
for selected fields, modification flags (`*_mod`). `frozen_submission` is a
snapshot table and does not have a corresponding audit table.

### revinfo

- `rev`: The revision number of the change.
- `timestamp`: The timestamp when the revision was made.
- `member_id`: The UUIDv7 of the member who made the revision, if applicable.
- `ip`: The IP address from which the revision was made, if applicable.
- `trace_id`: The trace identifier associated with the revision, if applicable.

Revisions written outside core, such as the root member insert in the `V3`
migration and the soft deletes of the `cleanupUncommittedAttachments`
scheduled function, take their `rev` from `revinfo_seq` and have no member, IP,
or trace.

## Revisions

Flyway applies versioned migrations in order and records them in
`flyway_schema_history`. The development Compose stack runs a migration
service. Production migrations require a separate step; see the
[infrastructure guide](https://github.com/leonfoliveira/forseti/blob/main/infrastructure/README.md)
before deployment.
