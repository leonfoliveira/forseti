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
3. Autojudge stores execution details in S3 and sends the result to the judged
   queue. Core updates the submission and leaderboard; the webapp receives
   updates over Server-Sent Events (SSE).

## Key Components

### Network

- **Route53**: AWS Route 53 is used for domain name system (DNS) management, routing user requests to the appropriate CloudFront distribution and ensuring high availability and reliability.
- **CloudFront**: AWS CloudFront is used as a content delivery network (CDN) in front of both the frontend (assets served from a private S3 bucket) and the core API. For the API nothing is cached: CloudFront terminates TLS close to the users and reuses connections to the origin. The load balancer only accepts HTTPS requests that come through CloudFront.
- **VPC**: Two availability zones with public and private subnets. The load balancer and the EC2 instances run in the public subnets (inbound access is restricted by security groups and there is no NAT gateway, to keep costs low), while the database and the cache run in private subnets without internet access.

### Computing

- **core**: The core backend service that handles the main application logic, including contest management, user management, and integration with other microservices. It has a RESTful API for communication with the frontend and other services and Server-Sent Events (SSE) for real-time updates, fanned out between instances through Redis pub/sub. It runs on Amazon ECS with the EC2 launch type behind an ALB (Application Load Balancer) that distributes incoming traffic across availability zones.
- **autojudge**: The autojudge service executes and evaluates submissions from the submission queue and publishes results to the judged queue. It runs on its own EC2 fleet, separate from core, because it needs access to the Docker daemon and executes untrusted code. In idle mode the fleet can scale to zero.

### Storage

- **webapp-bucket**: An S3 bucket that stores the frontend assets for the web application, which are then distributed via CloudFront.
- **core-bucket**: An S3 bucket used by the core backend service for storing and retrieving files, such as contest problem descriptions, submission code files, and other static assets required by the application. Browsers upload and download these files directly through signed URLs.
- **core-cache**: A caching layer for the core backend service deployed on AWS ElastiCache with Valkey (Redis-compatible), providing fast access to frequently used data and improving overall system performance. Sessions, leaderboard data and recent SSE messages are stored here to reduce database load and enhance response times.
- **core-db**: The primary database for the core backend service, deployed on AWS RDS for PostgreSQL. It stores all persistent data, including user information, contest details, and submission records, ensuring data durability and consistency.

### Messaging

- **Submission queue** (`<env>-submission-queue`): carries jobs from core to autojudge. Its dead-letter queue is the submission-failed queue consumed by core.
- **Submission-failed queue** (`<env>-submission-failed-queue`): carries failed jobs to core, which can mark them as failed.
- **Submission-judged queue** (`<env>-submission-judged-queue`): carries completed results back to core.
- **Auto-freeze queue** (`<env>-auto-freeze-queue`): receives messages from EventBridge Scheduler when a contest should freeze.

## Operating Modes

The infrastructure has two operating modes, so the system is cheap while idle and highly available while a contest is running:

- **idle**: A single availability zone with the smallest instances and no autojudge instances. Availability and latency are not a priority, and the monthly cost is minimal.
- **contest**: Core, the autojudge fleet, the database and the cache run in two availability zones with automatic failover, and the autojudge fleet keeps at least two instances ready and grows with the submission backlog.

The mode is a CloudFormation parameter switched before and after each contest.
See the [infrastructure guide](https://github.com/leonfoliveira/forseti/blob/main/infrastructure/production/README.md)
for stack dependencies, operating procedures, and known deployment limitations,
including migrations and sandbox image distribution.