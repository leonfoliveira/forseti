import * as cdk from "aws-cdk-lib";
import * as sqs from "aws-cdk-lib/aws-sqs";
import type { Construct } from "constructs";

import { Component } from "../shared/base";
import type { Config } from "../shared/config";

/**
 * The SQS queues and their dead-letter queues. A submission Autojudge fails to
 * judge three times goes to submission-failed-queue, which Core consumes to
 * mark it failed; what Core cannot process ends in a dead-letter queue.
 */
export class Messaging extends Component {
  public readonly submissionQueue: sqs.Queue;
  public readonly submissionFailedQueue: sqs.Queue;
  public readonly submissionDlq: sqs.Queue;
  public readonly submissionJudgedQueue: sqs.Queue;
  public readonly submissionJudgedDlq: sqs.Queue;
  public readonly autoFreezeQueue: sqs.Queue;
  public readonly autoFreezeDlq: sqs.Queue;

  constructor(scope: Construct, config: Config) {
    super(scope, "Messaging", config);

    this.submissionDlq = this.queue("SubmissionDlq", "submission-dlq");
    this.submissionFailedQueue = this.queue("SubmissionFailedQueue", "submission-failed-queue", {
      deadLetterQueue: { queue: this.submissionDlq, maxReceiveCount: 3 },
    });
    this.submissionQueue = this.queue("SubmissionQueue", "submission-queue", {
      // Long enough to judge a submission.
      visibilityTimeout: cdk.Duration.seconds(300),
      deadLetterQueue: { queue: this.submissionFailedQueue, maxReceiveCount: 3 },
    });

    this.submissionJudgedDlq = this.queue("SubmissionJudgedDlq", "submission-judged-dlq");
    this.submissionJudgedQueue = this.queue("SubmissionJudgedQueue", "submission-judged-queue", {
      deadLetterQueue: { queue: this.submissionJudgedDlq, maxReceiveCount: 3 },
    });

    this.autoFreezeDlq = this.queue("AutoFreezeDlq", "auto-freeze-dlq");
    this.autoFreezeQueue = this.queue("AutoFreezeQueue", "auto-freeze-queue", {
      deadLetterQueue: { queue: this.autoFreezeDlq, maxReceiveCount: 3 },
    });
  }

  private queue(id: string, component: string, props: Partial<sqs.QueueProps> = {}): sqs.Queue {
    const name = this.resourceName(component);
    const queue = new sqs.Queue(this, id, {
      queueName: name,
      deliveryDelay: cdk.Duration.seconds(0),
      visibilityTimeout: cdk.Duration.seconds(60),
      receiveMessageWaitTime: cdk.Duration.seconds(10),
      encryption: sqs.QueueEncryption.SQS_MANAGED,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      ...props,
    });
    this.nameTag(queue, name);
    return queue;
  }
}
