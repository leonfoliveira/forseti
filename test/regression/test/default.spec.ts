import { test } from "@playwright/test";

import { Actor } from "@/test/actor/Actor";
import { Contest, ContestStatus } from "@/test/entity/Contest";
import { Leaderboard } from "@/test/entity/Leaderboard";
import { Member, MemberType } from "@/test/entity/Member";
import { Problem } from "@/test/entity/Problem";
import {
  Submission,
  SubmissionAnswer,
  SubmissionLanguage,
  SubmissionStatus,
} from "@/test/entity/Submission";
import { Announcement } from "@/test/entity/Announcement";
import { Clarification } from "@/test/entity/Clarification";
import { PrintRequest, PrintRequestStatus } from "@/test/entity/PrintRequest";
import { Balloon, BalloonStatus } from "@/test/entity/Balloon";

/**
 * This test covers the default behaviour of a contest
 */
test("Default contest behaviour", async ({ page }) => {
  await page.goto("/");

  const slug = Math.random().toString(36).substring(2, 15);
  const contest: Contest = {
    slug,
    title: "New Contest",
    status: ContestStatus.NOT_STARTED,
    startAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(), // 1 hour later
    endAt: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(), // 2 hours later
    languages: [
      SubmissionLanguage.CPP_17,
      SubmissionLanguage.JAVA_21,
      SubmissionLanguage.PYTHON_312,
      SubmissionLanguage.NODE_22,
    ],
    ipCIDRs: "0.0.0.0/0",
  };
  const problem: Problem = {
    letter: "A",
    title: "Two Sum",
    descriptionFile: "description.pdf",
    testCasesFile: "test_cases.zip",
    timeLimit: 1000,
    memoryLimit: 256,
  };
  const rootMember: Member = {
    type: MemberType.ROOT,
    name: "Root",
    login: "root",
    password: "forsetijudge",
  };
  const adminMember: Member = {
    type: MemberType.ADMIN,
    name: "Admin",
    login: "admin",
    password: "forsetijudge",
  };
  const judgeMember: Member = {
    type: MemberType.JUDGE,
    name: "Judge",
    login: "judge",
    password: "judge",
  };
  const staffMember: Member = {
    type: MemberType.STAFF,
    name: "Staff",
    login: "staff",
    password: "staff",
  };
  const contestantMember: Member = {
    type: MemberType.CONTESTANT,
    name: "Contestant",
    login: "contestant",
    password: "contestant",
  };

  const rootActor = new Actor(page, rootMember);
  const adminActor = new Actor(page, adminMember);
  const judgeActor = new Actor(page, judgeMember);
  const staffActor = new Actor(page, staffMember);
  const contestantActor = new Actor(page, contestantMember);

  const leaderboard: Leaderboard = {
    rows: [
      {
        memberName: contestantMember.name,
        score: 1,
        cells: [
          {
            isAccepted: true,
            wrongSubmissions: 4,
          },
        ],
      },
    ],
  };

  const tleSubmission: Submission = {
    member: contestantMember,
    problem: problem,
    language: SubmissionLanguage.PYTHON_312,
    code: "code_time_limit_exceeded.py",
    status: SubmissionStatus.JUDGED,
    answer: SubmissionAnswer.TIME_LIMIT_EXCEEDED,
  };
  const reSubmission: Submission = {
    member: contestantMember,
    problem: problem,
    language: SubmissionLanguage.PYTHON_312,
    code: "code_runtime_error.py",
    status: SubmissionStatus.JUDGED,
    answer: SubmissionAnswer.RUNTIME_ERROR,
  };
  const meSubmission: Submission = {
    member: contestantMember,
    problem: problem,
    language: SubmissionLanguage.PYTHON_312,
    code: "code_memory_limit_exceeded.py",
    status: SubmissionStatus.JUDGED,
    answer: SubmissionAnswer.MEMORY_LIMIT_EXCEEDED,
  };
  const waSubmission: Submission = {
    member: contestantMember,
    problem: problem,
    language: SubmissionLanguage.PYTHON_312,
    code: "code_wrong_answer.py",
    status: SubmissionStatus.JUDGED,
    answer: SubmissionAnswer.WRONG_ANSWER,
  };
  const acSubmission: Submission = {
    member: contestantMember,
    problem: problem,
    language: SubmissionLanguage.PYTHON_312,
    code: "code_accepted.py",
    status: SubmissionStatus.JUDGED,
    answer: SubmissionAnswer.ACCEPTED,
  };

  const announcement: Announcement = {
    member: adminMember,
    text: "New announcement",
  };

  const clarification: Clarification = {
    member: contestantMember,
    problem: problem,
    text: "New clarification",
  };

  const submissionPrintRequest: PrintRequest = {
    member: contestantMember,
    filename: acSubmission.code,
    status: PrintRequestStatus.PENDING,
  };

  const uploadedPrintRequest: PrintRequest = {
    member: contestantMember,
    filename: waSubmission.code,
    status: PrintRequestStatus.PENDING,
  };

  await test.step("Root creates the contest through the API", async () => {
    await rootActor.createContest(contest);
  });

  await test.step("Root adds the members", async () => {
    await rootActor.signIn(contest);
    const rootOnSettingsPage = await rootActor.navigateToSettings(contest);
    await rootOnSettingsPage.fillContestForm(contest);
    await rootOnSettingsPage.openTab("members");
    await rootOnSettingsPage.fillMemberForm(adminMember);
    await rootOnSettingsPage.fillMemberForm(judgeMember);
    await rootOnSettingsPage.fillMemberForm(staffMember);
    await rootOnSettingsPage.fillMemberForm(contestantMember);
    await rootOnSettingsPage.saveSettings();
    await rootOnSettingsPage.signOut(contest);
  });

  await test.step("Contestant sees the wait page before the start", async () => {
    await contestantActor.signIn(contest);
    await contestantActor.checkHeader(contest);
    await contestantActor.toggleTheme();
    await contestantActor.checkWaitPage();
    await contestantActor.signOut(contest);
  });

  await test.step("Admin creates an announcement, adds a problem and starts the contest", async () => {
    await adminActor.signIn(contest);
    await adminActor.checkHeader(contest);
    const adminActorOnAbout = await adminActor.navigateToAbout(contest);
    await adminActorOnAbout.checkAbout(contest);
    const adminActorOnAnnouncements =
      await adminActorOnAbout.navigateToAnnouncements(contest);
    await adminActorOnAnnouncements.createAnnouncement(announcement);
    const adminActorOnSettings =
      await adminActorOnAnnouncements.navigateToSettings(contest);
    await adminActorOnSettings.openTab("problems");
    await adminActorOnSettings.fillProblemForm(problem);
    await adminActorOnSettings.openTab("contest");
    await adminActorOnSettings.saveSettings();
    await adminActorOnSettings.forceStart();
    contest.status = ContestStatus.IN_PROGRESS;
    await adminActor.signOut(contest);
  });

  // One balloon per contestant and problem, kept when the judge changes the verdict and resubmits
  const balloon: Balloon = {
    member: contestantMember,
    problem: problem,
    status: BalloonStatus.PENDING,
  };

  await test.step("Contestant submits, requests prints, asks a clarification and checks the dashboard", async () => {
    await contestantActor.signIn(contest);
    await contestantActor.checkHeader(contest);
    const contestantActonOnProblems =
      await contestantActor.navigateToProblems(contest);
    await contestantActonOnProblems.checkProblems([problem]);
    const contestantActonOnSubmissions =
      await contestantActonOnProblems.navigateToSubmissions(contest);
    await contestantActonOnSubmissions.createSubmission(tleSubmission);
    await contestantActonOnSubmissions.createSubmission(reSubmission);
    await contestantActonOnSubmissions.createSubmission(meSubmission);
    await contestantActonOnSubmissions.createSubmission(waSubmission);
    await contestantActonOnSubmissions.createSubmission(acSubmission);
    await contestantActonOnSubmissions.createPrintRequest(0);
    const contestantActonOnLeaderboard =
      await contestantActonOnSubmissions.navigateToLeaderboard(contest);
    await contestantActonOnLeaderboard.checkLeaderboard(leaderboard);
    const contestantActonOnClarificationsPage =
      await contestantActonOnLeaderboard.navigateToClarificationsPage(contest);
    await contestantActonOnClarificationsPage.createClarification(
      clarification,
    );
    const contestantActonOnAnnouncements =
      await contestantActonOnLeaderboard.navigateToAnnouncements(contest);
    await contestantActonOnAnnouncements.checkAnnouncements([announcement]);
    const contestantActonOnPrintRequestsPage =
      await contestantActonOnAnnouncements.navigateToPrintRequestsPage(contest);
    await contestantActonOnPrintRequestsPage.createPrintRequest(
      uploadedPrintRequest.filename,
    );
    await contestantActonOnPrintRequestsPage.checkPrintRequests([
      uploadedPrintRequest,
      submissionPrintRequest,
    ]);
    await contestantActonOnPrintRequestsPage.signOut(contest);
  });

  await test.step("Judge judges and resubmits a submission and answers the clarification", async () => {
    await judgeActor.signIn(contest);
    await judgeActor.checkHeader(contest);
    const judgeActorOnSubmissions =
      await judgeActor.navigateToSubmissions(contest);
    await judgeActorOnSubmissions.checkSubmissions([
      acSubmission,
      waSubmission,
      meSubmission,
      reSubmission,
      tleSubmission,
    ]);
    await judgeActorOnSubmissions.checkCannotResubmitAll();
    await judgeActorOnSubmissions.downloadSubmission(0);
    await judgeActorOnSubmissions.judgeSubmission(
      0,
      SubmissionAnswer.WRONG_ANSWER,
    );
    await judgeActorOnSubmissions.resubmitSubmission(
      0,
      SubmissionAnswer.ACCEPTED,
    );
    const judgeActorOnClarificationsPage =
      await judgeActorOnSubmissions.navigateToClarificationsPage(contest);
    await judgeActorOnClarificationsPage.answerClarification(0);
    await judgeActorOnClarificationsPage.publishClarification(0);
    await judgeActorOnClarificationsPage.signOut(contest);
  });

  await test.step("Staff prints and completes the print requests", async () => {
    await staffActor.signIn(contest);
    const staffActorOnPrintRequestsPage =
      await staffActor.navigateToPrintRequestsPage(contest);
    await staffActorOnPrintRequestsPage.checkPrintRequests([
      uploadedPrintRequest,
      submissionPrintRequest,
    ]);
    await staffActorOnPrintRequestsPage.printPrintRequest(0);
    await staffActorOnPrintRequestsPage.completePrintRequest(0);
    uploadedPrintRequest.status = PrintRequestStatus.COMPLETED;
    await staffActorOnPrintRequestsPage.printPrintRequest(1);
    await staffActorOnPrintRequestsPage.completePrintRequest(1);
    submissionPrintRequest.status = PrintRequestStatus.COMPLETED;
    await staffActorOnPrintRequestsPage.signOut(contest);
  });

  await test.step("Staff delivers the balloon of the solved problem", async () => {
    await staffActor.signIn(contest);
    const staffActorOnBalloonsPage =
      await staffActor.navigateToBalloonsPage(contest);
    await staffActorOnBalloonsPage.checkBalloons([balloon]);
    await staffActorOnBalloonsPage.deliverBalloon(0);
    balloon.status = BalloonStatus.DELIVERED;
    await staffActorOnBalloonsPage.checkBalloons([balloon]);
    await staffActorOnBalloonsPage.signOut(contest);
  });

  await test.step("Admin resubmits every submission", async () => {
    await adminActor.signIn(contest);
    const adminActorOnSubmissions =
      await adminActor.navigateToSubmissions(contest);
    await adminActorOnSubmissions.resubmitAllSubmissions([
      acSubmission,
      waSubmission,
      meSubmission,
      reSubmission,
      tleSubmission,
    ]);
    await adminActorOnSubmissions.signOut(contest);
  });

  await test.step("Admin pauses the contest, contestants cannot submit, and admin resumes it", async () => {
    await adminActor.signIn(contest);
    const adminActorOnSettings = await adminActor.navigateToSettings(contest);
    await adminActorOnSettings.pause();
    contest.status = ContestStatus.PAUSED;
    await adminActorOnSettings.checkHeader(contest);
    await adminActorOnSettings.signOut(contest);

    await contestantActor.signIn(contest);
    const contestantActorOnSubmissions =
      await contestantActor.navigateToSubmissions(contest);
    await contestantActorOnSubmissions.checkCannotCreateSubmission();
    await contestantActorOnSubmissions.signOut(contest);

    await adminActor.signIn(contest);
    const adminActorOnSettings2 = await adminActor.navigateToSettings(contest);
    await adminActorOnSettings2.resume();
    contest.status = ContestStatus.IN_PROGRESS;
    await adminActorOnSettings2.checkHeader(contest);
    await adminActorOnSettings2.signOut(contest);
  });

  await test.step("Admin freezes, ends and unfreezes the contest", async () => {
    await adminActor.signIn(contest);
    const adminActorOnSettings2 = await adminActor.navigateToSettings(contest);
    await adminActorOnSettings2.freeze();
    const adminActorOnLeaderboardPage =
      await adminActorOnSettings2.navigateToLeaderboard(contest);
    await adminActorOnLeaderboardPage.checkRevealer();
    const adminActorOnSettings3 =
      await adminActorOnLeaderboardPage.navigateToSettings(contest);
    await adminActorOnSettings3.forceEnd();
    contest.status = ContestStatus.ENDED;
    await adminActorOnSettings3.checkHeader(contest);
    await adminActorOnSettings3.unfreeze();
  });
});
