import { AxiosClient } from "@/adapter/axios/AxiosClient";
import { S3BucketRepository } from "@/adapter/axios/bucket/S3BucketRepository";
import { AxiosAnnouncementRepository } from "@/adapter/axios/repository/AxiosAnnouncementRepository";
import { AxiosAttachmentRepository } from "@/adapter/axios/repository/AxiosAttachmentRepository";
import { AxiosAuthenticationRepository } from "@/adapter/axios/repository/AxiosAuthenticationRepository";
import { AxiosBalloonRepository } from "@/adapter/axios/repository/AxiosBalloonRepository";
import { AxiosClarificationRepository } from "@/adapter/axios/repository/AxiosClarificationRepository";
import { AxiosContestRepository } from "@/adapter/axios/repository/AxiosContestRepository";
import { AxiosDashboardRepository } from "@/adapter/axios/repository/AxiosDashboardRepository";
import { AxiosPrintRequestRepository } from "@/adapter/axios/repository/AxiosPrintRequestRepository";
import { AxiosSessionRepository } from "@/adapter/axios/repository/AxiosSessionRepository";
import { AxiosSubmissionRepository } from "@/adapter/axios/repository/AxiosSubmissionRepository";
import { ConsoleLogger } from "@/adapter/console/ConsoleLogger";
import { LocalStorageKeyValueRepository } from "@/adapter/localstorage/LocalStorageKeyValueRepository";
import { SSEAdminDashboardRoomListener } from "@/adapter/sse/SSEAdminDashboardRoomListener";
import { SSEAuditorDashboardRoomListener } from "@/adapter/sse/SSEAuditorDashboardRoomListener";
import { SSEContestantDashboardRoomListener } from "@/adapter/sse/SSEContestantDashboardRoomListener";
import { SSEContestWaitingRoomListener } from "@/adapter/sse/SSEContestWaitingRoomListener";
import { SSEJudgeDashboardRoomListener } from "@/adapter/sse/SSEJudgeDashboardRoomListener";
import { SSEMemberPrivateRoomListener } from "@/adapter/sse/SSEMemberPrivateRoomListener";
import { SSESpectatorDashboardRoomListener } from "@/adapter/sse/SSESpectatorDashboardRoomListener";
import { SSEStaffDashboardRoomListener } from "@/adapter/sse/SSEStaffDashboardRoomListener";
import { AnnouncementReader } from "@/port/input/usecase/announcement/AnnouncementReader";
import { AnnouncementWriter } from "@/port/input/usecase/announcement/AnnouncementWriter";
import { AttachmentReader } from "@/port/input/usecase/attachment/AttachmentReader";
import { AttachmentWriter } from "@/port/input/usecase/attachment/AttachmentWriter";
import { AuthenticationWriter } from "@/port/input/usecase/authentication/AuthenticationWriter";
import { BalloonReader } from "@/port/input/usecase/balloon/BalloonReader";
import { BalloonWriter } from "@/port/input/usecase/balloon/BalloonWriter";
import { ClarificationReader } from "@/port/input/usecase/clarification/ClarificationReader";
import { ClarificationWriter } from "@/port/input/usecase/clarification/ClarificationWriter";
import { ContestReader } from "@/port/input/usecase/contest/ContestReader";
import { ContestWriter } from "@/port/input/usecase/contest/ContestWriter";
import { DashboardReader } from "@/port/input/usecase/dashboard/DashboardReader";
import { PrintRequestReader } from "@/port/input/usecase/printRequest/PrintRequestReader";
import { PrintRequestWriter } from "@/port/input/usecase/printRequest/PrintRequestWriter";
import { SessionReader } from "@/port/input/usecase/session/SessionReader";
import { SessionWriter } from "@/port/input/usecase/session/SessionWriter";
import { SubmissionReader } from "@/port/input/usecase/submission/SubmissionReader";
import { SubmissionWriter } from "@/port/input/usecase/submission/SubmissionWriter";
import { Logger } from "@/port/output/logger/Logger";
import { KeyValueRepository } from "@/port/output/repository/KeyValueRepository";
import { AdminDashboardRoomListener } from "@/port/output/sse/AdminDashboardRoomListener";
import { AuditorDashboardRoomListener } from "@/port/output/sse/AuditorDashboardRoomListener";
import { ContestantDashboardRoomListener } from "@/port/output/sse/ContestantDashboardRoomListener";
import { ContestWaitingRoomListener } from "@/port/output/sse/ContestWaitingRoomListener";
import { JudgeDashboardRoomListener } from "@/port/output/sse/JudgeDashboardRoomListener";
import { MemberPrivateRoomListener } from "@/port/output/sse/MemberPrivateRoomListener";
import { SpectatorDashboardRoomListener } from "@/port/output/sse/SpectatorDashboardRoomListener";
import { StaffDashboardRoomListener } from "@/port/output/sse/StaffDashboardRoomListener";
import { AnnouncementService } from "@/service/AnnouncementService";
import { AttachmentService } from "@/service/AttachmentService";
import { AuthenticationService } from "@/service/AuthenticationService";
import { BalloonService } from "@/service/BalloonService";
import { ClarificationService } from "@/service/ClarificationService";
import { ContestService } from "@/service/ContestService";
import { DashboardService } from "@/service/DashboardService";
import { PrintRequestService } from "@/service/PrintRequestService";
import { SessionService } from "@/service/SessionService";
import { SubmissionService } from "@/service/SubmissionService";

import { env } from "./env";

const logger = new ConsoleLogger(env.logLevel);

// Repositories
const axiosClient = new AxiosClient(env.apiUrl, logger);

const announcementRepository = new AxiosAnnouncementRepository(axiosClient);
const attachmentRepository = new AxiosAttachmentRepository(axiosClient);
const authenticationRepository = new AxiosAuthenticationRepository(axiosClient);
const clarificationRepository = new AxiosClarificationRepository(axiosClient);
const contestRepository = new AxiosContestRepository(axiosClient);
const dashboardRepository = new AxiosDashboardRepository(axiosClient);
const sessionRepository = new AxiosSessionRepository(axiosClient);
const keyValueRepository = new LocalStorageKeyValueRepository(logger);
const submissionRepository = new AxiosSubmissionRepository(axiosClient);
const bucketRepository = new S3BucketRepository();
const printRequestRepository = new AxiosPrintRequestRepository(axiosClient);
const balloonRepository = new AxiosBalloonRepository(axiosClient);

// Services
const attachmentService = new AttachmentService(
  attachmentRepository,
  bucketRepository,
  logger,
);
const authenticationService = new AuthenticationService(
  authenticationRepository,
);
const clarificationService = new ClarificationService(clarificationRepository);
const contestService = new ContestService(contestRepository, attachmentService);
const dashboardService = new DashboardService(dashboardRepository);
const sessionService = new SessionService(sessionRepository);
const submissionService = new SubmissionService(
  submissionRepository,
  attachmentService,
);
const announcementService = new AnnouncementService(announcementRepository);
const printRequestService = new PrintRequestService(printRequestRepository);
const balloonService = new BalloonService(balloonRepository);

// SSE Listeners
const adminDashboardRoomListener = new SSEAdminDashboardRoomListener(
  env.apiUrl,
  logger,
);
const judgeDashboardRoomListener = new SSEJudgeDashboardRoomListener(
  env.apiUrl,
  logger,
);
const staffDashboardRoomListener = new SSEStaffDashboardRoomListener(
  env.apiUrl,
  logger,
);
const auditorDashboardRoomListener = new SSEAuditorDashboardRoomListener(
  env.apiUrl,
  logger,
);
const contestantDashboardRoomListener = new SSEContestantDashboardRoomListener(
  env.apiUrl,
  logger,
);
const spectatorDashboardRoomListener = new SSESpectatorDashboardRoomListener(
  env.apiUrl,
  logger,
);
const contestWaitingRoomListener = new SSEContestWaitingRoomListener(
  env.apiUrl,
  logger,
);
const memberPrivateRoomListener = new SSEMemberPrivateRoomListener(
  env.apiUrl,
  logger,
);

const Composition: {
  attachmentReader: AttachmentReader;
  attachmentWriter: AttachmentWriter;
  authenticationWriter: AuthenticationWriter;
  contestReader: ContestReader;
  contestWriter: ContestWriter;
  dashboardReader: DashboardReader;
  sessionReader: SessionReader;
  sessionWriter: SessionWriter;
  keyValueRepository: KeyValueRepository;
  logger: Logger;
  submissionReader: SubmissionReader;
  submissionWriter: SubmissionWriter;
  clarificationReader: ClarificationReader;
  clarificationWriter: ClarificationWriter;
  announcementReader: AnnouncementReader;
  announcementWriter: AnnouncementWriter;
  adminDashboardRoomListener: AdminDashboardRoomListener;
  judgeDashboardRoomListener: JudgeDashboardRoomListener;
  staffDashboardRoomListener: StaffDashboardRoomListener;
  auditorDashboardRoomListener: AuditorDashboardRoomListener;
  contestantDashboardRoomListener: ContestantDashboardRoomListener;
  spectatorDashboardRoomListener: SpectatorDashboardRoomListener;
  contestWaitingRoomListener: ContestWaitingRoomListener;
  memberPrivateRoomListener: MemberPrivateRoomListener;
  printRequestReader: PrintRequestReader;
  printRequestWriter: PrintRequestWriter;
  balloonReader: BalloonReader;
  balloonWriter: BalloonWriter;
} = {
  attachmentReader: attachmentService,
  attachmentWriter: attachmentService,
  authenticationWriter: authenticationService,
  contestReader: contestService,
  contestWriter: contestService,
  dashboardReader: dashboardService,
  sessionReader: sessionService,
  sessionWriter: sessionService,
  keyValueRepository,
  logger,
  submissionReader: submissionService,
  submissionWriter: submissionService,
  clarificationReader: clarificationService,
  clarificationWriter: clarificationService,
  announcementReader: announcementService,
  announcementWriter: announcementService,
  adminDashboardRoomListener: adminDashboardRoomListener,
  judgeDashboardRoomListener: judgeDashboardRoomListener,
  staffDashboardRoomListener: staffDashboardRoomListener,
  auditorDashboardRoomListener: auditorDashboardRoomListener,
  contestantDashboardRoomListener: contestantDashboardRoomListener,
  spectatorDashboardRoomListener: spectatorDashboardRoomListener,
  contestWaitingRoomListener: contestWaitingRoomListener,
  memberPrivateRoomListener: memberPrivateRoomListener,
  printRequestReader: printRequestService,
  printRequestWriter: printRequestService,
  balloonReader: balloonService,
  balloonWriter: balloonService,
};

export { Composition };
