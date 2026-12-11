# Architecture Overview

Forseti consists of a webapp, core API, and automatic judge. The diagram
illustrates their main AWS interactions; local development uses Docker Compose
and Floci in place of AWS services.

![Architecture diagram](img/architecture.jpg)

## Submission flow

1. A contestant uploads source code through a signed S3 URL and submits it
   through the core API.
2. When automatic judging is enabled, core publishes a job to the submission
   queue. Autojudge downloads the code and test cases and runs them in a
   Docker/Isolate sandbox.
3. Autojudge stores the execution output in S3 and sends the result to the judged
   queue. Core updates the submission and leaderboard; the webapp receives
   updates over Server-Sent Events (SSE).

## Key Components

### Network

- **Route53**: AWS Route 53 is used for domain name system (DNS) management, routing user requests to the appropriate CloudFront distribution and ensuring high availability and reliability.
- **CloudFront**: AWS CloudFront is used as a content delivery network (CDN) in front of both the frontend (assets served from a private S3 bucket) and the core API. For the API nothing is cached: CloudFront terminates TLS close to the users and reuses connections to the origin. The load balancer only accepts requests that come through CloudFront.
- **AWS WAF**: A web ACL on the core API's CloudFront distribution rate limits requests per IP address (sign-in and the whole API) and blocks known malicious IP addresses and request patterns before they reach the load balancer.
- **VPC**: Two availability zones, each with a public and a private subnet. Only the load balancer and a NAT instance run in the public subnets. Core, autojudge, the database and the cache run in the private subnets; core and autojudge reach AWS services through the NAT instance (a small EC2 instance instead of a NAT gateway, to keep costs low) and S3 through a gateway endpoint.

### Computing

- **core**: The core backend service that handles the main application logic, including contest management, user management, and integration with other microservices. It has a RESTful API for communication with the frontend and other services and Server-Sent Events (SSE) for real-time updates, fanned out between instances through Redis pub/sub. It runs on Amazon ECS with the EC2 launch type on an Auto Scaling group, behind an ALB (Application Load Balancer) that distributes incoming traffic across availability zones.
- **autojudge**: The autojudge service executes and evaluates submissions from the submission queue and publishes results to the judged queue. It runs on its own EC2 fleet, separate from core, because it needs access to the Docker daemon and executes untrusted code. Its Auto Scaling group follows the size of the submission queue (one instance per `AutojudgeDesiredSubmissionsByInstance` submissions), always keeps at least one instance running, and never stops an instance in the middle of a submission.

- **functions**: Scheduled AWS Lambda functions written in TypeScript for maintenance jobs, such as deleting the files of attachments that were uploaded but never committed. EventBridge Scheduler invokes them asynchronously; they run in the private subnets and reach the database and S3. See [Production deployment](deployment.md#scheduled-functions).

### Storage

- **webapp-bucket**: An S3 bucket that stores the frontend assets for the web application, which are then distributed via CloudFront.
- **core-bucket**: An S3 bucket used by the core backend service for storing and retrieving files, such as contest problem descriptions, submission code files, and other static assets required by the application. Browsers upload and download these files directly through signed URLs. An upload URL is signed for the exact size and content type declared when it is requested (at most 10 MiB), so S3 rejects any other upload.
- **core-cache**: A caching layer for the core backend service deployed on AWS ElastiCache (Redis OSS 7.1, a single node), providing fast access to frequently used data and improving overall system performance. Sessions, leaderboard data and recent SSE messages are stored here to reduce database load and enhance response times.
- **core-db**: The primary database for the core backend service, deployed on AWS RDS for PostgreSQL. It stores all persistent data, including user information, contest details, and submission records, ensuring data durability and consistency.

### Observability

- **Telemetry**: Core and autojudge send traces, metrics and logs through OpenTelemetry to an AWS Distro for OpenTelemetry (ADOT) collector sidecar in each task, which forwards them to AWS X-Ray and Amazon CloudWatch. The webapp reports page loads, errors and API calls to CloudWatch RUM, and its requests join the same X-Ray traces as Core. A submission can be followed in one trace from the browser through core and autojudge and back. See [Telemetry](telemetry.md).

### Messaging

- **Submission queue** (`<env>-submission-queue`): carries jobs from core to autojudge. Its dead-letter queue is the submission-failed queue consumed by core.
- **Submission-failed queue** (`<env>-submission-failed-queue`): carries failed jobs to core, which can mark them as failed.
- **Submission-judged queue** (`<env>-submission-judged-queue`): carries completed results back to core.
- **Auto-freeze queue** (`<env>-auto-freeze-queue`): receives messages from EventBridge Scheduler when a contest should freeze.

## Availability and Pausing

The VPC spans two availability zones, and the Core and Autojudge Auto Scaling groups can place hosts in either of them. The data stores and the network egress are single instances: the database is not Multi-AZ, the cache is one node without automatic failover, and the NAT instance runs in one availability zone. Capacity is set by stack parameters (for example `CoreMaxCount` and `AutojudgeMaxCount`), changed through the deploy workflow.

Production is either running or paused:

- **Running**: Core runs 1 to `CoreMaxCount` tasks, scaled on CPU, and Autojudge runs `AutojudgeMinCount` (default 1) to `AutojudgeMaxCount` tasks, scaled on the size of the submission queue.
- **Paused**: the **Pause Production** workflow sets the Core and Autojudge minimum counts to `0`, so every task stops and the hosts are terminated, disables the scheduled functions and the alarm actions, and stops the database and the NAT instance. The webapp still loads, but the API is offline. **Resume Production** reverts it. The cache, the load balancer, CloudFront, WAF, and S3 cannot be stopped and keep being billed.

See the [infrastructure guide](https://github.com/leonfoliveira/forseti/blob/main/infrastructure/README.md)
for stack dependencies, operating procedures, and known deployment limitations,
including migrations and sandbox image distribution. How core and autojudge are
configured on AWS is described in [Production deployment](deployment.md).
