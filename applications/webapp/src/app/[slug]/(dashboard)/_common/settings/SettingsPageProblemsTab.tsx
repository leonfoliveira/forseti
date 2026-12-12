import type { ParseKeys } from "i18next";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  DownloadIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from "lucide-react";
import { useRef } from "react";
import { useFieldArray, UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";

import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { ColorPicker } from "@/app/_lib/component/form/ColorPicker";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { LogStepInput } from "@/app/_lib/component/form/LogStepInput";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Badge } from "@/app/_lib/component/shadcn/badge";
import { Button } from "@/app/_lib/component/shadcn/button";
import { FieldError, FieldSet } from "@/app/_lib/component/shadcn/field";
import { Input } from "@/app/_lib/component/shadcn/input";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemMedia,
} from "@/app/_lib/component/shadcn/item";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/app/_lib/component/shadcn/native-select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/app/_lib/component/shadcn/tooltip";
import { useContestStatusWatcher } from "@/app/_lib/hook/useContestStatusWatcher";
import { useErrorHandler } from "@/app/_lib/hook/useErrorHandler";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import { I18nEnum } from "@/app/_lib/i18n/i18nEnum";
import {
  ATTACHMENT_MAX_SIZE_BYTES,
  CONTEST_PROBLEMS_MAX_COUNT,
  PROBLEM_FLOAT_TOLERANCE_DEFAULT,
  PROBLEM_FLOAT_TOLERANCE_MAX,
  PROBLEM_FLOAT_TOLERANCE_STEP_FLOOR,
  PROBLEM_MEMORY_LIMIT_MAX_MB,
  PROBLEM_TEST_CASES_MAX_COUNT,
  PROBLEM_TIME_LIMIT_MAX_MS,
  PROBLEM_TITLE_MAX_LENGTH,
  SettingsFormType,
} from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { Composition } from "@/config/composition";
import { ContestStatus } from "@/domain/enumerate/ContestStatus";
import { ProblemCheckerType } from "@/domain/enumerate/ProblemCheckerType";
import { SubmissionLanguage } from "@/domain/enumerate/SubmissionLanguage";
import { AttachmentResponseDTO } from "@/port/dto/response/attachment/AttachmentResponseDTO";
import { ContestWithMembersAndProblemsResponseDTO } from "@/port/dto/response/contest/ContestWithMembersAndProblemsResponseDTO";
import { ColorUtil } from "@/util/ColorUtil";
import { ProblemLoader } from "@/util/ProblemLoader";
import { TEST_CASES_MAX_UNCOMPRESSED_BYTES } from "@/util/TestCasesZipValidator";

const BYTES_PER_MB = 1024 * 1024;
const ATTACHMENT_MAX_SIZE_MB = ATTACHMENT_MAX_SIZE_BYTES / BYTES_PER_MB;
const TEST_CASES_MAX_UNCOMPRESSED_MB =
  TEST_CASES_MAX_UNCOMPRESSED_BYTES / BYTES_PER_MB;

type Props = {
  contest: ContestWithMembersAndProblemsResponseDTO;
  form: UseFormReturn<SettingsFormType>;
  isUpdateLoading?: boolean;
};

export function SettingsPageProblemsTab({
  contest,
  form,
  isUpdateLoading,
}: Props) {
  const { t } = useTranslation();
  const errorHandler = useErrorHandler();
  const toast = useToast();
  const contestStatus = useContestStatusWatcher();
  const loadPackageState = useLoadableState();
  const packageFileInputRef = useRef<HTMLInputElement>(null);

  const { fields, append, remove, move } = useFieldArray({
    control: form.control,
    name: "problems",
  });
  const problemValues = useWatch({ control: form.control, name: "problems" });

  async function loadProblems(file: File) {
    Composition.logger.debug(
      `Starting to load problems from package: ${file.name}`,
    );
    loadPackageState.start();

    try {
      const problems = await ProblemLoader.loadFromZip(file);
      append(problems);
      loadPackageState.finish();
      Composition.logger.debug(
        `Loaded ${problems.length} problems from package successfully`,
      );
    } catch (error) {
      await loadPackageState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.settings.SettingsPageProblemsTab.loadProblemsFailed",
          ),
      });
    } finally {
      if (packageFileInputRef.current) {
        packageFileInputRef.current.value = "";
      }
    }
  }

  async function downloadAttachment(attachment: AttachmentResponseDTO) {
    Composition.logger.debug(
      `Starting to download attachment: ${attachment.filename}`,
    );

    try {
      await Composition.attachmentReader.download(contest.id, attachment);

      Composition.logger.debug(
        `Attachment downloaded successfully: ${attachment.filename}`,
      );
    } catch (error) {
      await errorHandler.handle(error as Error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.settings.SettingsPageProblemsTab.downloadAttachmentFailed",
          ),
      });
    }
  }

  const hasContestEnded = contestStatus === ContestStatus.ENDED;
  const problemsError =
    form.formState.errors.problems?.message ??
    form.formState.errors.problems?.root?.message;

  return (
    <FieldSet disabled={isUpdateLoading || hasContestEnded}>
      <div className="flex flex-col gap-4" data-testid="settings-problems-tab">
        <div className="flex justify-end gap-2">
          <Input
            hidden
            ref={packageFileInputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed"
            onChange={(e) =>
              e.target.files?.[0] && loadProblems(e.target.files[0])
            }
            data-testid="problem-package-file-input"
          />
          <AsyncButton
            type="button"
            variant="outline"
            onClick={() => packageFileInputRef.current?.click()}
            isLoading={loadPackageState.isLoading}
            data-testid="load-problems-package-button"
          >
            <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.buttonLoadPackage" />
            <UploadIcon />
          </AsyncButton>
          <Button
            type="button"
            variant="destructive"
            disabled={fields.length === 0}
            onClick={() => remove()}
            data-testid="clear-problems-button"
          >
            <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.buttonClearAll" />
            <TrashIcon />
          </Button>
        </div>
        {fields.map((field, index) => (
          <Item key={field.id} variant="outline" data-testid="problem-item">
            <ItemMedia className="flex flex-col">
              <Badge
                className="font-md text-lg"
                style={{
                  backgroundColor: form.watch(`problems.${index}.color`),
                }}
                data-testid="problem-letter"
              >
                <span
                  style={{
                    color: ColorUtil.getForegroundColor(
                      form.watch(`problems.${index}.color`),
                    ),
                  }}
                >
                  {String.fromCharCode(65 + index)}
                </span>
              </Badge>
              <ControlledField
                form={form}
                name={`problems.${index}.color`}
                field={
                  <ColorPicker
                    aria-label={t(
                      "[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelColor",
                      { letter: String.fromCharCode(65 + index) },
                    )}
                    data-testid="problem-color"
                  />
                }
              />
            </ItemMedia>
            <ItemContent>
              <div className="grid grid-cols-2 gap-3">
                <ControlledField
                  className="col-span-2"
                  form={form}
                  name={`problems.${index}.title`}
                  label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelTitle"
                  field={<Input data-testid="problem-title" />}
                  description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionTitle"
                  descriptionValues={{ max: PROBLEM_TITLE_MAX_LENGTH }}
                />

                <ControlledField
                  form={form}
                  name={`problems.${index}.timeLimitMs`}
                  label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelTimeLimit"
                  field={
                    <Input
                      type="number"
                      step="500"
                      max={PROBLEM_TIME_LIMIT_MAX_MS}
                      data-testid="problem-time-limit"
                    />
                  }
                  description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionTimeLimit"
                  descriptionValues={{ max: PROBLEM_TIME_LIMIT_MAX_MS }}
                />

                <ControlledField
                  form={form}
                  name={`problems.${index}.memoryLimitMb`}
                  label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelMemoryLimit"
                  field={
                    <Input
                      type="number"
                      step="64"
                      max={PROBLEM_MEMORY_LIMIT_MAX_MB}
                      data-testid="problem-memory-limit"
                    />
                  }
                  description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionMemoryLimit"
                  descriptionValues={{ max: PROBLEM_MEMORY_LIMIT_MAX_MB }}
                />

                <ControlledField
                  form={form}
                  name={`problems.${index}.checkerType`}
                  label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelChecker"
                  field={
                    <NativeSelect data-testid="problem-checker-type">
                      <NativeSelectOption value={ProblemCheckerType.TOKENS}>
                        <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.checkerTokens" />
                      </NativeSelectOption>
                      <NativeSelectOption value={ProblemCheckerType.FLOAT}>
                        <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.checkerFloat" />
                      </NativeSelectOption>
                      <NativeSelectOption value={ProblemCheckerType.CUSTOM}>
                        <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.checkerCustom" />
                      </NativeSelectOption>
                    </NativeSelect>
                  }
                  description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionChecker"
                />

                {problemValues?.[index]?.checkerType ===
                ProblemCheckerType.FLOAT ? (
                  <ControlledField
                    form={form}
                    name={`problems.${index}.floatTolerance`}
                    label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelFloatTolerance"
                    field={
                      <LogStepInput
                        min={0}
                        max={PROBLEM_FLOAT_TOLERANCE_MAX}
                        floor={PROBLEM_FLOAT_TOLERANCE_STEP_FLOOR}
                        fallback={parseFloat(PROBLEM_FLOAT_TOLERANCE_DEFAULT)}
                        data-testid="problem-float-tolerance"
                      />
                    }
                    description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionFloatTolerance"
                    descriptionValues={{ max: PROBLEM_FLOAT_TOLERANCE_MAX }}
                  />
                ) : problemValues?.[index]?.checkerType ===
                  ProblemCheckerType.CUSTOM ? (
                  <ControlledField
                    form={form}
                    name={`problems.${index}.checkerLanguage`}
                    label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelCheckerLanguage"
                    field={
                      <NativeSelect data-testid="problem-checker-language">
                        <NativeSelectOption value="" disabled />
                        {Object.values(SubmissionLanguage).map((language) => (
                          <NativeSelectOption key={language} value={language}>
                            <FormattedMessage
                              id={I18nEnum.getSubmissionLanguage(language)}
                            />
                          </NativeSelectOption>
                        ))}
                      </NativeSelect>
                    }
                    description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionCheckerLanguage"
                  />
                ) : (
                  <div />
                )}

                <div>
                  <ControlledField
                    form={form}
                    name={`problems.${index}.newDescription`}
                    label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelDescription"
                    field={
                      <Input
                        type="file"
                        accept="application/pdf"
                        data-testid="problem-description"
                      />
                    }
                    description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionDescription"
                    descriptionValues={{ maxMb: ATTACHMENT_MAX_SIZE_MB }}
                  />

                  {field.description && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="mt-2 w-full justify-start"
                      title={field.description.filename}
                      onClick={() => downloadAttachment(field.description!!)}
                      data-testid="problem-description-download"
                    >
                      <DownloadIcon />
                      <span className="truncate underline">
                        {field.description.filename}
                      </span>
                    </Button>
                  )}
                </div>

                <div>
                  <ControlledField
                    form={form}
                    name={`problems.${index}.newTestCases`}
                    label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelTestCases"
                    field={
                      <Input
                        type="file"
                        accept=".zip,application/zip,application/x-zip-compressed"
                        data-testid="problem-test-cases"
                      />
                    }
                    description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionTestCases"
                    descriptionValues={{
                      max: PROBLEM_TEST_CASES_MAX_COUNT,
                      maxMb: ATTACHMENT_MAX_SIZE_MB,
                      maxUncompressedMb: TEST_CASES_MAX_UNCOMPRESSED_MB,
                    }}
                  />

                  {field.testCases && (
                    <Button
                      type="button"
                      variant="secondary"
                      className="mt-2 w-full justify-start"
                      title={field.testCases.filename}
                      onClick={() => downloadAttachment(field.testCases!!)}
                      data-testid="problem-test-cases-download"
                    >
                      <DownloadIcon />
                      <span className="truncate underline">
                        {field.testCases.filename}
                      </span>
                    </Button>
                  )}
                </div>

                {problemValues?.[index]?.checkerType ===
                  ProblemCheckerType.CUSTOM && (
                  <div className="col-span-2">
                    <ControlledField
                      form={form}
                      name={`problems.${index}.newChecker`}
                      label="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.labelCheckerCode"
                      field={
                        <Input type="file" data-testid="problem-checker-code" />
                      }
                      description="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.descriptionCheckerCode"
                      descriptionValues={{ maxMb: ATTACHMENT_MAX_SIZE_MB }}
                    />

                    {field.checker && (
                      <Button
                        type="button"
                        variant="secondary"
                        className="mt-2 w-full justify-start"
                        title={field.checker.filename}
                        onClick={() => downloadAttachment(field.checker!!)}
                        data-testid="problem-checker-download"
                      >
                        <DownloadIcon />
                        <span className="truncate underline">
                          {field.checker.filename}
                        </span>
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </ItemContent>
            <ItemActions>
              <div className="flex flex-col gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      aria-label={t(
                        "[slug].(dashboard)._common.settings.SettingsPageProblemsTab.tooltipMoveUp",
                      )}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={index === 0}
                      onClick={() => move(index, index - 1)}
                      data-testid="move-problem-up-button"
                    >
                      <ChevronUpIcon />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.tooltipMoveUp" />
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      aria-label={t(
                        "[slug].(dashboard)._common.settings.SettingsPageProblemsTab.tooltipMoveDown",
                      )}
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={index === fields.length - 1}
                      onClick={() => move(index, index + 1)}
                      data-testid="move-problem-down-button"
                    >
                      <ChevronDownIcon />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.tooltipMoveDown" />
                  </TooltipContent>
                </Tooltip>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      aria-label={t(
                        "[slug].(dashboard)._common.settings.SettingsPageProblemsTab.tooltipRemove",
                      )}
                      type="button"
                      className="mt-5"
                      size="sm"
                      variant="destructive"
                      onClick={() => remove(index)}
                      data-testid="remove-problem-button"
                    >
                      <TrashIcon />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>
                    <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.tooltipRemove" />
                  </TooltipContent>
                </Tooltip>
              </div>
            </ItemActions>
          </Item>
        ))}
        {problemsError && (
          <FieldError>
            <FormattedMessage id={problemsError as ParseKeys} />
          </FieldError>
        )}
        <Button
          type="button"
          disabled={fields.length >= CONTEST_PROBLEMS_MAX_COUNT}
          onClick={() =>
            append({
              title: "",
              color: ColorUtil.getRandom(),
              timeLimitMs: "1000",
              memoryLimitMb: PROBLEM_MEMORY_LIMIT_MAX_MB.toString(),
              checkerType: ProblemCheckerType.TOKENS,
              floatTolerance: PROBLEM_FLOAT_TOLERANCE_DEFAULT,
              checkerLanguage: "",
            } as SettingsFormType["problems"][number])
          }
          data-testid="add-problem-button"
        >
          <PlusIcon />
          <FormattedMessage id="[slug].(dashboard)._common.settings.SettingsPageProblemsTab.buttonNewProblem" />
        </Button>
      </div>
    </FieldSet>
  );
}
