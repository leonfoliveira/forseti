import { screen } from "@testing-library/react";

import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { MemberType } from "@/domain/enumerate/MemberType";
import { PrintRequestStatus } from "@/domain/enumerate/PrintRequestStatus";
import { SubmissionAnswer } from "@/domain/enumerate/SubmissionAnswer";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { SubmissionStatus } from "@/domain/enumerate/SubmissionStatus";
import { renderWithProviders } from "@/test/render-with-providers";

describe("I18nEnum", () => {
  it.each([
    [ContestStatus.NOT_STARTED, "Not Started"],
    [ContestStatus.IN_PROGRESS, "In Progress"],
    [ContestStatus.ENDED, "Ended"],
  ])("should render ContestStatus correctly", async (value, expected) => {
    await renderWithProviders(
      <FormattedMessage id={I18nEnum.getContestStatus(value)} />,
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it.each([
    [MemberType.ROOT, "Root"],
    [MemberType.ADMIN, "Admin"],
    [MemberType.JUDGE, "Judge"],
    [MemberType.STAFF, "Staff"],
    [MemberType.AUDITOR, "Auditor"],
    [MemberType.CONTESTANT, "Contestant"],
    [MemberType.UNOFFICIAL_CONTESTANT, "Unofficial Contestant"],
  ])("should render MemberType correctly", async (value, expected) => {
    await renderWithProviders(
      <FormattedMessage id={I18nEnum.getMemberType(value)} />,
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it.each([
    [SubmissionStatus.JUDGED, "Judged"],
    [SubmissionStatus.FAILED, "Failed"],
    [SubmissionStatus.JUDGING, "Judging"],
  ])("should render SubmissionStatus correctly", async (value, expected) => {
    await renderWithProviders(
      <FormattedMessage id={I18nEnum.getSubmissionStatus(value)} />,
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it.each([
    [SubmissionAnswer.ACCEPTED, "Accepted"],
    [SubmissionAnswer.WRONG_ANSWER, "Wrong Answer"],
    [SubmissionAnswer.COMPILATION_ERROR, "Compilation Error"],
    [SubmissionAnswer.RUNTIME_ERROR, "Runtime Error"],
    [SubmissionAnswer.MEMORY_LIMIT_EXCEEDED, "Memory Limit Exceeded"],
    [SubmissionAnswer.TIME_LIMIT_EXCEEDED, "Time Limit Exceeded"],
  ])("should render SubmissionAnswer correctly", async (value, expected) => {
    await renderWithProviders(
      <FormattedMessage id={I18nEnum.getSubmissionAnswer(value)} />,
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it.each([
    [SubmissionLanguage.C_17, "C 17"],
    [SubmissionLanguage.CPP_17, "C++ 17"],
    [SubmissionLanguage.JAVA_21, "Java 21"],
    [SubmissionLanguage.KOTLIN_2, "Kotlin 2"],
    [SubmissionLanguage.PYTHON_312, "Python 3.12"],
    [SubmissionLanguage.NODE_22, "Node 22"],
  ])("should render SubmissionLanguage correctly", async (value, expected) => {
    await renderWithProviders(
      <FormattedMessage id={I18nEnum.getSubmissionLanguage(value)} />,
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it.each([
    [PrintRequestStatus.PENDING, "Pending"],
    [PrintRequestStatus.COMPLETED, "Completed"],
    [PrintRequestStatus.REFUSED, "Refused"],
  ])("should render PrintRequestStatus correctly", async (value, expected) => {
    await renderWithProviders(
      <FormattedMessage id={I18nEnum.getPrintRequestStatus(value)} />,
    );
    expect(screen.getByText(expected)).toBeInTheDocument();
  });
});
