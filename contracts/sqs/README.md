# SQS message contracts

JSON Schemas (draft 2020-12) of the messages exchanged between core and
autojudge through SQS. Both sides test against them:

- the producer's serialized message must validate against the schema;
- the consumer must parse every message in the schema's `examples`;
- language and answer enums must match the producer's and consumer's enums.

| Schema | Producer | Consumer |
| --- | --- | --- |
| `submission.schema.json` | core `SubmissionQueueSQSProducer` | autojudge `SubmissionMessage`; core `SubmissionFailedSQSConsumer` |
| `submission-judged.schema.json` | autojudge `SQSSubmissionJudgedQueueProducer` | core `SubmissionJudgedSQSConsumer` |

Change a contract here first, then update the producer and consumer tests
(`applications/core/src/test/kotlin/com/forsetijudge/core/contract/` and
`applications/autojudge/test/unit/test_contracts.py`).
