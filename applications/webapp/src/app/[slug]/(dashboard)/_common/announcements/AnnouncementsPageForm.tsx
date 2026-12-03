import { joiResolver } from "@hookform/resolvers/joi";
import { SendIcon } from "lucide-react";
import { useForm } from "react-hook-form";

import { AsyncButton } from "@/app/_lib/component/form/AsyncButton";
import { ControlledField } from "@/app/_lib/component/form/ControlledField";
import { Form } from "@/app/_lib/component/form/Form";
import { FormattedMessage } from "@/app/_lib/component/i18n/FormattedMessage";
import { Button } from "@/app/_lib/component/shadcn/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/app/_lib/component/shadcn/card";
import { FieldSet } from "@/app/_lib/component/shadcn/field";
import { Separator } from "@/app/_lib/component/shadcn/separator";
import { Textarea } from "@/app/_lib/component/shadcn/textarea";
import { useLoadableState } from "@/app/_lib/hook/useLoadableState";
import { useToast } from "@/app/_lib/hook/useToast";
import {
  AnnouncementForm,
  AnnouncementFormType,
} from "@/app/[slug]/(dashboard)/_common/announcements/AnnouncementForm";
import { Composition } from "@/config/composition";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";

type Props = {
  contestId: string;
  onCreate: (announcement: AnnouncementResponseDTO) => void;
  onClose: () => void;
};

export function AnnouncementsPageForm({ contestId, onCreate, onClose }: Props) {
  const createAnnouncementState = useLoadableState();
  const toast = useToast();

  const form = useForm<AnnouncementFormType>({
    resolver: joiResolver(AnnouncementForm.schema),
    defaultValues: AnnouncementForm.getDefault(),
  });

  async function createAnnouncement(data: AnnouncementFormType) {
    Composition.logger.debug(
      `Creating announcement with data: ${JSON.stringify(data)}`,
    );
    createAnnouncementState.start();

    try {
      const newAnnouncement = await Composition.announcementWriter.create(
        contestId,
        AnnouncementForm.toInputDTO(data),
      );

      toast.success(
        "[slug].(dashboard)._common.announcements.AnnouncementsPageForm.createSuccessfull",
      );
      onCreate(newAnnouncement);
      form.reset();
      createAnnouncementState.finish();
      Composition.logger.debug(
        `Announcement created successfully: ${newAnnouncement.id}`,
      );

      onClose();
    } catch (error) {
      await createAnnouncementState.fail(error, {
        default: () =>
          toast.error(
            "[slug].(dashboard)._common.announcements.AnnouncementsPageForm.createFailed",
          ),
      });
    }
  }

  return (
    <Card className="w-full max-w-4xl" data-testid="announcement-form">
      <CardHeader>
        <CardTitle>
          <FormattedMessage id="[slug].(dashboard)._common.announcements.AnnouncementsPageForm.title" />
        </CardTitle>
        <CardDescription>
          <FormattedMessage id="[slug].(dashboard)._common.announcements.AnnouncementsPageForm.subtitle" />
        </CardDescription>
      </CardHeader>
      <Separator />
      <CardContent>
        <Form onSubmit={form.handleSubmit(createAnnouncement)}>
          <FieldSet disabled={createAnnouncementState.isLoading}>
            <ControlledField
              form={form}
              name="text"
              label="[slug].(dashboard)._common.announcements.AnnouncementsPageForm.text"
              field={<Textarea data-testid="announcement-form-text" />}
            />
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                data-testid="announcement-form-cancel"
              >
                <FormattedMessage id="[slug].(dashboard)._common.announcements.AnnouncementsPageForm.cancel" />
              </Button>
              <AsyncButton
                type="submit"
                icon={<SendIcon size={16} />}
                isLoading={createAnnouncementState.isLoading}
                data-testid="announcement-form-submit"
              >
                <FormattedMessage id="[slug].(dashboard)._common.announcements.AnnouncementsPageForm.broadcast" />
              </AsyncButton>
            </div>
          </FieldSet>
        </Form>
      </CardContent>
    </Card>
  );
}
