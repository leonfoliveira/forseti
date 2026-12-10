import { MegaphoneIcon } from "lucide-react";

import { FormattedDateTime } from "@/app/_lib/component/i18n/FormattedDateTime";
import { Card, CardContent } from "@/app/_lib/component/shadcn/card";
import { AnnouncementResponseDTO } from "@/port/dto/response/announcement/AnnouncementResponseDTO";
import { MemberResponseDTO } from "@/port/dto/response/member/MemberResponseDTO";

type Props = {
  announcement: AnnouncementResponseDTO;
  /** The member who made the announcement, resolved from the dashboard members. */
  member?: MemberResponseDTO;
};

export function AnnouncementsPageCard({ announcement, member }: Props) {
  return (
    <Card
      className="border-l-info gap-3 border-l-4 py-4"
      data-testid="announcement-card"
    >
      <CardContent>
        <div className="flex items-center gap-3">
          <div className="bg-info/10 text-info flex size-9 shrink-0 items-center justify-center rounded-md">
            <MegaphoneIcon size={18} />
          </div>
          <div>
            <p
              className="text-sm font-semibold"
              data-testid="announcement-member-name"
            >
              {member?.name}
            </p>
            <p
              className="text-muted-foreground text-xs"
              data-testid="announcement-created-at"
            >
              <FormattedDateTime timestamp={announcement.createdAt} />
            </p>
          </div>
        </div>
        <p
          className="mt-3 text-sm leading-relaxed whitespace-pre-wrap"
          data-testid="announcement-text"
        >
          {announcement.text}
        </p>
      </CardContent>
    </Card>
  );
}
