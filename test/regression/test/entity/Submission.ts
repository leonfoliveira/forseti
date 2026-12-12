import { Member } from "@/test/entity/Member";
import { Problem } from "@/test/entity/Problem";

export type Submission = {
  member: Member;
  problem: Problem;
  language: SubmissionLanguage;
  code: string;
  status: SubmissionStatus;
  answer: SubmissionAnswer;
};

export enum SubmissionLanguage {
  PYTHON_312 = "Python 3.12 (CPython)",
  CPP_17 = "GNU G++17 13 (-O2)",
  JAVA_21 = "Java 21 (OpenJDK)",
  NODE_22 = "Node.js 22",
}

export enum SubmissionStatus {
  JUDGED = "Judged",
  FAILED = "Failed",
  JUDGING = "Judging",
}

export enum SubmissionAnswer {
  ACCEPTED = "Accepted",
  WRONG_ANSWER = "Wrong Answer",
  TIME_LIMIT_EXCEEDED = "Time Limit Exceeded",
  MEMORY_LIMIT_EXCEEDED = "Memory Limit Exceeded",
  RUNTIME_ERROR = "Runtime Error",
  COMPILATION_ERROR = "Compilation Error",
}
