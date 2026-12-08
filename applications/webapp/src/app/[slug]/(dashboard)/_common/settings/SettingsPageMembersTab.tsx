import type { ParseKeys } from "i18next";
import { PlusIcon, TrashIcon, UploadIcon } from "lucide-react";
import { useRef } from "react";
import { useFieldArray, UseFormReturn } from "react-hook-form";

import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import { FieldError, FieldSet } from "@/app/_lib/component/shadcn/field";
import { Input } from "@/app/_lib/component/shadcn/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/app/_lib/component/shadcn/native-select";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/app/_lib/component/shadcn/table";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import {
  CONTEST_MEMBERS_MAX_COUNT,
  SettingsFormType,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { Composition } from "@/config/composition";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { MemberType } from "@/domain/enumerate/MemberType";
import { MemberLoader } from "@/util/MemberLoader";

type Props = {
  form: UseFormReturn<SettingsFormType>;
  isUpdateLoading?: boolean;
};

export function SettingsPageMembersTab({ form, isUpdateLoading }: Props) {
  const loadCsvState = useLoadableState();
  const memberFileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const contestStatus = useContestStatusWatcher();

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: "members",
  });

  async function loadCsv(file: File) {
    Composition.logger.debug(
      `Starting to load members from CSV file: ${file.name}`,
    );
    loadCsvState.start();

    try {
      const members = await MemberLoader.loadFromCsv(file);
      replace(members);
      if (memberFileInputRef.current) {
        memberFileInputRef.current.value = "";
      }
      loadCsvState.finish();
      Composition.logger.debug(
        `Loaded ${members.length} members from CSV file successfully`,
      );
    } catch (error) {
      await loadCsvState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.settings.SettingsPageMembersTab.loadMembersFailed",
          ),
      });
    }
  }

  const hasContestEnded = contestStatus === ContestStatus.ENDED;
  const membersError =
    form.formState.errors.members?.message ??
    form.formState.errors.members?.root?.message;

  return (
    <FieldSet className="min-w-0" disabled={isUpdateLoading || hasContestEnded}>
      <div
        className="flex min-w-0 flex-col gap-4"
        data-testid="settings-members-tab"
      >
        <div className="flex justify-end">
          <Input
            className="hidden"
            ref={memberFileInputRef}
            type="file"
            accept=".csv"
            onChange={(e) =>
              e.target.files?.[0] && loadCsv(e.target.files?.[0] as File)
            }
            data-testid="member-file-input"
          />
          <AsyncButton
            type="button"
            variant="outline"
            onClick={() => memberFileInputRef.current?.click()}
            isLoading={loadCsvState.isLoading}
          >
            <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.buttonLoadCsv" />
            <UploadIcon />
          </AsyncButton>
        </div>
        <Table className="min-w-4xl">
          <TableHeader>
            <TableRow>
              <TableHead>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.headerName" />
              </TableHead>
              <TableHead>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.headerType" />
              </TableHead>
              <TableHead>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.headerLogin" />
              </TableHead>
              <TableHead>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.headerPassword" />
              </TableHead>
              <TableHead>
                <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.headerIp" />
              </TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {fields.map((field, index) => (
              <TableRow key={field.id} data-testid="member-row">
                <TableCell className="min-w-44">
                  <ControlledField
                    className="gap-0"
                    form={form}
                    name={`members.${index}.name`}
                    field={<Input data-testid="member-name" />}
                  />
                </TableCell>
                <TableCell className="min-w-40">
                  <ControlledField
                    className="gap-0"
                    form={form}
                    name={`members.${index}.type`}
                    field={
                      <NativeSelect data-testid="member-type">
                        <NativeSelectOption value="" />
                        {Object.keys(MemberType)
                          .filter((type) => type !== MemberType.ROOT)
                          .map((type) => (
                            <NativeSelectOption key={type} value={type}>
                              <FormattedMessage
                                id={I18nEnum.getMemberType(type as MemberType)}
                              />
                            </NativeSelectOption>
                          ))}
                      </NativeSelect>
                    }
                  />
                </TableCell>
                <TableCell className="min-w-40">
                  <ControlledField
                    className="gap-0"
                    form={form}
                    name={`members.${index}.login`}
                    field={<Input data-testid="member-login" />}
                  />
                </TableCell>
                <TableCell className="min-w-40">
                  <ControlledField
                    className="gap-0"
                    form={form}
                    name={`members.${index}.password`}
                    field={
                      <Input
                        type="password"
                        placeholder={field._id ? "********" : ""}
                        data-testid="member-password"
                      />
                    }
                  />
                </TableCell>
                <TableCell className="min-w-36">
                  <ControlledField
                    className="gap-0"
                    form={form}
                    name={`members.${index}.ip`}
                    field={<Input data-testid="member-ip" />}
                  />
                </TableCell>
                <TableCell className="w-12 text-right">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        type="button"
                        size="xs"
                        variant="destructive"
                        onClick={() => remove(index)}
                        data-testid="remove-member-button"
                      >
                        <TrashIcon />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.tooltipRemove" />
                    </TooltipContent>
                  </Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <Separator />
        {membersError && (
          <FieldError>
            <FormattedMessage id={membersError as ParseKeys} />
          </FieldError>
        )}
        <Button
          type="button"
          disabled={fields.length >= CONTEST_MEMBERS_MAX_COUNT}
          onClick={() =>
            append({
              name: "",
              type: "" as MemberType,
              login: "",
              password: "",
              ip: "",
            })
          }
          data-testid="add-member-button"
        >
          <PlusIcon />
          <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.buttonNewMember" />
        </Button>
      </div>
    </FieldSet>
  );
}
