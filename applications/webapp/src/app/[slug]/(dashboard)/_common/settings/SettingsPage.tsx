import clsx from "clsx";
import type { ParseKeys } from "i18next";
import { AlertCircleIcon, SaveIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { ConfirmationDialog } from "@/app/_lib/component/feedback/ConfirmationDialog";
import { Form } from "@/app/_lib/component/form/Form";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Page } from "@/app/_lib/component/page/Page";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/app/_lib/component/shadcn/alert";
import { Button } from "@/app/_lib/component/shadcn/button";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/app/_lib/component/shadcn/card";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { Tabs, TabsList, TabsTrigger } from "@/app/_lib/component/shadcn/tabs";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { ContestSlice } from "@/app/_lib/store/slice/ContestSlice";
import { AdminDashboardSlice } from "@/app/_lib/store/slice/dashboard/AdminDashboardSlice";
import { useAppDispatch } from "@/app/_lib/store/Store";
import {
  CONTEST_MEMBERS_MAX_COUNT,
  CONTEST_PROBLEMS_MAX_COUNT,
  MEMBER_LOGIN_MAX_LENGTH,
  MEMBER_NAME_MAX_LENGTH,
  MEMBER_PASSWORD_MAX_LENGTH,
  SettingsForm,
  SettingsFormType,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { SettingsPageContestTab } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageContestTab";
import { SettingsPageMembersTab } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageMembersTab";
import { SettingsPageProblemsTab } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageProblemsTab";
import { Composition } from "@/config/composition";
import { routes } from "@/config/routes";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { LeaderboardResponseDTO } from "@/port/dto/response/leaderboard/LeaderboardResponseDTO";

type Props = {
  contest: ContestWithMembersAndProblemsResponseDTO;
  leaderboard: LeaderboardResponseDTO;
};

enum TabKey {
  CONTEST = "contest",
  PROBLEMS = "problems",
  MEMBERS = "members",
}

export function SettingsPage({ contest, leaderboard }: Props) {
  const contestStatus = useContestStatusWatcher();
  const updateContestState = useLoadableState();
  const toast = useToast();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const [selectedTab, setSelectedTab] = useState<TabKey>(TabKey.CONTEST);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);

  const form = useForm<SettingsFormType>({
    resolver: SettingsForm.resolver(contestStatus),
    defaultValues: SettingsForm.fromResponseDTO(contest),
  });

  const problemsCount =
    useWatch({ control: form.control, name: "problems" })?.length ?? 0;
  const membersCount =
    useWatch({ control: form.control, name: "members" })?.length ?? 0;

  function reset() {
    form.reset(SettingsForm.fromResponseDTO(contest));
  }

  useEffect(() => {
    reset();
  }, [contest]);

  async function updateSettings(data: SettingsFormType) {
    updateContestState.start();
    try {
      const inputDTO = SettingsForm.toInputDTO(data);
      if (contestStatus !== ContestStatus.NOT_STARTED) {
        inputDTO.startAt = contest.startAt;
      }
      const updatedContest = await Composition.contestWriter.update(
        contest.id,
        inputDTO,
      );

      if (updatedContest.slug !== contest.slug) {
        /* Redirect to new path if slug has changed */
        navigate(routes.CONTEST_SETTINGS(updatedContest.slug));
      } else {
        const dashboard = await Composition.dashboardReader.getAdminDashboard(
          contest.id,
        );

        dispatch(AdminDashboardSlice.actions.set(dashboard));
        dispatch(ContestSlice.actions.set(updatedContest));

        toast.success(
          "[slug].(dashboard)._common.settings.SettingsPage.saveSuccess",
        );
        setIsConfirmDialogOpen(false);
      }
      updateContestState.finish("Settings saved successfully.");
    } catch (error) {
      await updateContestState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.settings.SettingsPage.saveError",
          ),
      });
    }
  }

  const hasContestValidationError = !!form.formState.errors.contest;
  const hasProblemsValidationError = !!form.formState.errors.problems;
  const hasMembersValidationError = !!form.formState.errors.members;

  const isUpdateLoading = updateContestState.isLoading;
  const isContestEnded = contestStatus === ContestStatus.ENDED;

  return (
    <Page
      title="[slug].(dashboard)._common.settings.SettingsPage.pageTitle"
      description="[slug].(dashboard)._common.settings.SettingsPage.pageDescription"
    >
      <div>
        <Tabs
          value={selectedTab}
          onValueChange={(value) => setSelectedTab(value as TabKey)}
          className="border-placeholder items-center"
        >
          <TabsList className="bg-muted h-10 border">
            <TabsTrigger
              value="contest"
              data-testid="settings-contest-tab-trigger"
            >
              <p
                className={clsx(
                  hasContestValidationError && "text-destructive",
                )}
              >
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.contestTab" />
              </p>
            </TabsTrigger>
            <TabsTrigger
              value="problems"
              data-testid="settings-problems-tab-trigger"
            >
              <p
                className={clsx(
                  hasProblemsValidationError && "text-destructive",
                )}
              >
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.problemsTab" />
              </p>
            </TabsTrigger>
            <TabsTrigger
              value="members"
              data-testid="settings-members-tab-trigger"
            >
              <p
                className={clsx(
                  hasMembersValidationError && "text-destructive",
                )}
              >
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.membersTab" />
              </p>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Form onSubmit={form.handleSubmit(() => setIsConfirmDialogOpen(true))}>
          <Card className="mt-4 w-full">
            <CardContent>
              {contestStatus === ContestStatus.IN_PROGRESS && (
                <Alert className="bg-warning/10 border-warning/30 mb-5">
                  <AlertCircleIcon className="stroke-warning" />
                  <AlertDescription className="text-foreground">
                    <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.contestInProgress" />
                  </AlertDescription>
                </Alert>
              )}

              {selectedTab === TabKey.CONTEST && (
                <SettingsPageContestTab
                  contest={contest}
                  leaderboard={leaderboard}
                  form={form}
                  isUpdateLoading={isUpdateLoading}
                />
              )}

              {selectedTab === TabKey.PROBLEMS && (
                <SettingsPageProblemsTab
                  contest={contest}
                  form={form}
                  isUpdateLoading={isUpdateLoading}
                />
              )}

              {selectedTab === TabKey.MEMBERS && (
                <SettingsPageMembersTab
                  form={form}
                  isUpdateLoading={isUpdateLoading}
                />
              )}
            </CardContent>

            <Separator />
            <CardFooter className="justify-end gap-3">
              <Button type="button" variant="outline" onClick={reset}>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.reset" />
              </Button>
              <Button type="submit" data-testid="save-settings-button">
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.save" />
                <SaveIcon />
              </Button>

              <ConfirmationDialog
                isOpen={isConfirmDialogOpen}
                title="[slug].(dashboard)._common.settings.SettingsPage.dialogTitle"
                description="[slug].(dashboard)._common.settings.SettingsPage.dialogDescription"
                content={
                  contestStatus !== ContestStatus.NOT_STARTED && (
                    <Alert variant="destructive" className="mt-2">
                      <AlertCircleIcon />
                      <AlertTitle className="line-clamp-none">
                        <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.contestInProgress" />
                      </AlertTitle>
                      <AlertDescription>
                        <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPage.dialogInProgressAlertDescription" />
                      </AlertDescription>
                    </Alert>
                  )
                }
                onCancel={() => setIsConfirmDialogOpen(false)}
                onConfirm={form.handleSubmit(updateSettings)}
                isLoading={updateContestState.isLoading}
              />
            </CardFooter>
          </Card>
        </Form>

        {selectedTab === TabKey.PROBLEMS && (
          <Alert
            className="bg-muted/50 mt-4 w-full py-2"
            data-testid="problems-help"
          >
            <AlertDescription className="text-xs">
              <FormattedMessage
                id="[slug].(dashboard)._common.settings.SettingsPage.problemsHelp"
                values={{
                  count: problemsCount,
                  max: CONTEST_PROBLEMS_MAX_COUNT,
                }}
              />
              <HelpExample
                label="problems.zip"
                id="[slug].(dashboard)._common.settings.SettingsPage.problemsHelpZipExample"
              />
              <HelpExample
                label="A/problem.json"
                id="[slug].(dashboard)._common.settings.SettingsPage.problemsHelpJsonExample"
              />
            </AlertDescription>
          </Alert>
        )}

        {selectedTab === TabKey.MEMBERS && (
          <Alert
            className="bg-muted/50 mt-4 w-full py-2"
            data-testid="members-help"
          >
            <AlertDescription className="text-xs">
              <FormattedMessage
                id="[slug].(dashboard)._common.settings.SettingsPage.membersHelp"
                values={{
                  count: membersCount,
                  max: CONTEST_MEMBERS_MAX_COUNT,
                  nameMax: MEMBER_NAME_MAX_LENGTH,
                  loginMax: MEMBER_LOGIN_MAX_LENGTH,
                  passwordMax: MEMBER_PASSWORD_MAX_LENGTH,
                }}
              />
              <HelpExample
                label="members.csv"
                id="[slug].(dashboard)._common.settings.SettingsPage.membersHelpCsvExample"
              />
              <HelpExample
                label="members.json"
                id="[slug].(dashboard)._common.settings.SettingsPage.membersHelpJsonExample"
              />
            </AlertDescription>
          </Alert>
        )}
      </div>
    </Page>
  );
}

/**
 * An example file of the settings help, with its lines and tab indentation.
 */
function HelpExample({ label, id }: { label: string; id: ParseKeys }) {
  return (
    <div className="mt-2 w-full min-w-0">
      <span className="font-mono font-semibold">{label}</span>
      <pre
        className="bg-card text-card-foreground mt-1 overflow-x-auto rounded-md border p-2 font-mono whitespace-pre tab-4"
        data-testid="settings-help-example"
      >
        <FormattedMessage id={id} />
      </pre>
    </div>
  );
}
