import axios from "axios";

import { config } from "@/test/config";
import { Contest } from "@/test/entity/Contest";
import { Member, MemberType } from "@/test/entity/Member";
import { SubmissionLanguage } from "@/test/entity/Submission";

type Session = {
  id: string;
  csrfToken: string;
};

export class ApiAdapter {
  private session: Session | null = null;

  async createContest(contest: Contest): Promise<string> {
    return (await this.postContest(contest)).id;
  }

  private async postContest(
    contest: Contest,
  ): Promise<{ id: string; version: number }> {
    try {
      const session = await this.getSession();
      const response = await axios.post(
        `${config.API_URL}/v1/contests`,
        {
          slug: contest.slug,
          title: contest.title,
          startAt: contest.startAt,
          endAt: contest.endAt,
          languages: contest.languages.map((language) =>
            this.translateLanguage(language),
          ),
        },
        {
          headers: {
            Cookie: `session_id=${session.id};`,
            "x-csrf-token": session.csrfToken,
          },
        },
      );

      return { id: response.data.id, version: response.data.version };
    } catch (error) {
      console.error("Error creating contest:", error);
      throw error;
    }
  }

  async createStartedContest(
    contest: Contest,
    members: Member[],
  ): Promise<string> {
    const created = await this.postContest(contest);
    const contestId = created.id;
    const headers = await this.authHeaders();

    const updated = await axios.put(
      `${config.API_URL}/v1/contests/${contestId}`,
      {
        version: created.version,
        slug: contest.slug,
        title: contest.title,
        languages: contest.languages.map((language) =>
          this.translateLanguage(language),
        ),
        startAt: contest.startAt,
        endAt: contest.endAt,
        autoFreezeAt: null,
        ipCIDRs: [],
        settings: {
          autoJudgeMode: "ENABLED",
          isClarificationEnabled: true,
          isPrintRequestEnabled: true,
          isBalloonEnabled: true,
          isSpectatorEnabled: true,
        },
        members: members.map((member) => ({
          type: this.translateMemberType(member.type),
          name: member.name,
          login: member.login,
          password: member.password,
        })),
        problems: [],
      },
      { headers },
    );
    await axios.patch(
      `${config.API_URL}/v1/contests/${contestId}:force-start`,
      { version: updated.data.version },
      { headers },
    );

    return contestId;
  }

  private async authHeaders() {
    const session = await this.getSession();
    return {
      Cookie: `session_id=${session.id};`,
      "x-csrf-token": session.csrfToken,
    };
  }

  private translateMemberType(type: MemberType): string {
    const valueToKey = Object.fromEntries(
      Object.entries(MemberType).map(([key, value]) => [value, key]),
    );
    return valueToKey[type];
  }

  private translateLanguage(language: SubmissionLanguage): string {
    const valueToKey = Object.fromEntries(
      Object.entries(SubmissionLanguage).map(([key, value]) => [value, key]),
    );
    return valueToKey[language];
  }

  private async getSession(): Promise<Session> {
    if (!this.session) {
      return this.rootSignIn();
    }
    return this.session;
  }

  private async rootSignIn(): Promise<Session> {
    const response = await axios.post<Session>(
      `${config.API_URL}/v1/root:sign-in`,
      {
        password: config.ROOT_PASSWORD,
      },
    );

    this.session = response.data;
    return this.session;
  }
}
