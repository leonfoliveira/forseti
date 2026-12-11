/**
 * Payload of the CONTEST_UPDATED event: the contest's current slug, which may have changed, and the member who updated it.
 */
export type ContestUpdatedPayloadDTO = {
  slug: string;
  memberId: string;
};
