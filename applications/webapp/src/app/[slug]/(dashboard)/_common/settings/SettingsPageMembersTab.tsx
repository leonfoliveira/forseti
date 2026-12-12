import type { ParseKeys } from "i18next";
import { PlusIcon, TrashIcon, UploadIcon } from "lucide-react";
import { useRef } from "react";
import { useFieldArray, UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";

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

type MemberFileFormat = "csv" | "json";

const MEMBER_FILE_LOADERS: Record<
  MemberFileFormat,
  (file: File) => Promise<SettingsFormType["members"]>
> = {
  csv: MemberLoader.loadFromCsv,
  json: MemberLoader.loadFromJson,
};

/**
 * The non-empty logins of the loaded members that repeat a login of the
 * members in the form or of another loaded member; logins must be unique.
 */
function findDuplicatedLogins(
  current: SettingsFormType["members"],
  loaded: SettingsFormType["members"],
): string[] {
  const seen = new Set(current.map((member) => member.login));
  const duplicated = new Set<string>();
  for (const { login } of loaded) {
    if (login && seen.has(login)) {
      duplicated.add(login);
    }
    seen.add(login);
  }
  return [...duplicated];
}

export function SettingsPageMembersTab({ form, isUpdateLoading }: Props) {
  const { t } = useTranslation();

  /**
   * Names a field of a member row for screen readers, such as "Login, member 3", since the rows have no visible labels.
   */
  function cellLabel(
    header:
      | "headerName"
      | "headerType"
      | "headerLogin"
      | "headerPassword"
      | "headerIp",
    index: number,
  ) {
    return t(
      "[slug].(dashboard)._common.settings.SettingsPageMembersTab.cellLabel",
      {
        field: t(
          `[slug].(dashboard)._common.settings.SettingsPageMembersTab.${header}`,
        ),
        row: index + 1,
      },
    );
  }
  const loadCsvState = useLoadableState();
  const loadJsonState = useLoadableState();
  const csvFileInputRef = useRef<HTMLInputElement>(null);
  const jsonFileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const contestStatus = useContestStatusWatcher();

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "members",
  });

  async function loadMembers(file: File, format: MemberFileFormat) {
    const loadState = format === "csv" ? loadCsvState : loadJsonState;
    const inputRef = format === "csv" ? csvFileInputRef : jsonFileInputRef;
    Composition.logger.debug(
      `Starting to load members from ${format.toUpperCase()} file: ${file.name}`,
    );
    loadState.start();

    try {
      const members = await MEMBER_FILE_LOADERS[format](file);
      const duplicatedLogins = findDuplicatedLogins(
        form.getValues("members") ?? [],
        members,
      );
      if (duplicatedLogins.length > 0) {
        loadState.finish();
        toast.error(
          "[slug].(dashboard)._common.settings.SettingsPageMembersTab.loadMembersDuplicatedLogins",
          { logins: duplicatedLogins.join(", ") },
        );
        return;
      }
      append(members);
      loadState.finish();
      Composition.logger.debug(
        `Loaded ${members.length} members from ${format.toUpperCase()} file successfully`,
      );
    } catch (error) {
      await loadState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.settings.SettingsPageMembersTab.loadMembersFailed",
          ),
      });
    } finally {
      if (inputRef.current) {
        inputRef.current.value = "";
      }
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
        <div className="flex justify-end gap-2">
          <Input
            hidden
            ref={csvFileInputRef}
            type="file"
            accept=".csv"
            onChange={(e) =>
              e.target.files?.[0] && loadMembers(e.target.files[0], "csv")
            }
            data-testid="member-file-input"
          />
          <AsyncButton
            type="button"
            variant="outline"
            onClick={() => csvFileInputRef.current?.click()}
            isLoading={loadCsvState.isLoading}
            data-testid="load-members-csv-button"
          >
            <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.buttonLoadCsv" />
            <UploadIcon />
          </AsyncButton>
          <Input
            hidden
            ref={jsonFileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) =>
              e.target.files?.[0] && loadMembers(e.target.files[0], "json")
            }
            data-testid="member-json-file-input"
          />
          <AsyncButton
            type="button"
            variant="outline"
            onClick={() => jsonFileInputRef.current?.click()}
            isLoading={loadJsonState.isLoading}
            data-testid="load-members-json-button"
          >
            <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.buttonLoadJson" />
            <UploadIcon />
          </AsyncButton>
          <Button
            type="button"
            variant="destructive"
            disabled={fields.length === 0}
            onClick={() => remove()}
            data-testid="clear-members-button"
          >
            <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.buttonClearAll" />
            <TrashIcon />
          </Button>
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
              <TableHead>
                <span className="sr-only">
                  <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageMembersTab.headerActions" />
                </span>
              </TableHead>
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
                    field={
                      <Input
                        aria-label={cellLabel("headerName", index)}
                        data-testid="member-name"
                      />
                    }
                  />
                </TableCell>
                <TableCell className="min-w-40">
                  <ControlledField
                    className="gap-0"
                    form={form}
                    name={`members.${index}.type`}
                    field={
                      <NativeSelect
                        aria-label={cellLabel("headerType", index)}
                        data-testid="member-type"
                      >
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
                    field={
                      <Input
                        aria-label={cellLabel("headerLogin", index)}
                        data-testid="member-login"
                      />
                    }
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
                        aria-label={cellLabel("headerPassword", index)}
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
                    field={
                      <Input
                        aria-label={cellLabel("headerIp", index)}
                        data-testid="member-ip"
                      />
                    }
                  />
                </TableCell>
                <TableCell className="w-12 text-right">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        aria-label={t(
                          "[slug].(dashboard)._common.settings.SettingsPageMembersTab.tooltipRemove",
                        )}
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
