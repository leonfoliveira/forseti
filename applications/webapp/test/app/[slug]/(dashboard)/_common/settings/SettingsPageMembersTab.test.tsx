import { fireEvent, screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";

import { useToast } from "@/app/_lib/hook/useToast";
import { SettingsFormType } from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { SettingsPageMembersTab } from "@/app/[slug]/(dashboard)/_common/settings/SettingsPageMembersTab";
import { MemberType } from "@/domain/enumerate/MemberType";
import { expectNoA11yViolations } from "@/test/a11y/axe";
import {
  renderHookWithProviders,
  renderWithProviders,
} from "@/test/render-with-providers";

describe("SettingsPageMembersTab", () => {
  it("fills the form with members", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    fireEvent.click(screen.getByTestId("add-member-button"));

    fireEvent.change(screen.getByTestId("member-name"), {
      target: { value: "New Member" },
    });
    fireEvent.change(screen.getByTestId("member-type"), {
      target: { value: MemberType.CONTESTANT },
    });
    fireEvent.change(screen.getByTestId("member-login"), {
      target: { value: "newmemberlogin" },
    });
    fireEvent.change(screen.getByTestId("member-password"), {
      target: { value: "newmemberpassword" },
    });
    fireEvent.change(screen.getByTestId("member-ip"), {
      target: { value: "192.168.0.1" },
    });

    expect(form.current.getValues("members")).toEqual([
      {
        name: "New Member",
        type: MemberType.CONTESTANT,
        login: "newmemberlogin",
        password: "newmemberpassword",
        ip: "192.168.0.1",
      },
    ]);

    fireEvent.click(screen.getByTestId("remove-member-button"));
    expect(form.current.getValues("members")).toEqual([]);
  });

  it("loads members from CSV", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    fireEvent.change(screen.getByTestId("member-file-input"), {
      target: {
        files: [
          new File(
            [
              "New Member,CONTESTANT,newmemberlogin,newmemberpassword,192.168.0.1",
            ],
            "members.csv",
            { type: "text/csv" },
          ),
        ],
      },
    });

    await waitFor(() => {
      expect(form.current.getValues("members")).toEqual([
        {
          name: "New Member",
          type: MemberType.CONTESTANT,
          login: "newmemberlogin",
          password: "newmemberpassword",
          ip: "192.168.0.1",
        },
      ]);
    });
  });

  it("shows toast on load error", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    fireEvent.change(screen.getByTestId("member-file-input"), {
      target: {
        files: [new File([], "members.csv", { type: "text/csv" })],
      },
    });

    await waitFor(() => {
      expect(useToast().error).toHaveBeenCalled();
    });
  });

  it("loads members from JSON", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    fireEvent.change(screen.getByTestId("member-json-file-input"), {
      target: {
        files: [
          new File(
            [
              JSON.stringify([
                {
                  name: "New Member",
                  type: "CONTESTANT",
                  login: "newmemberlogin",
                  password: "newmemberpassword",
                  ip: "192.168.0.1",
                },
              ]),
            ],
            "members.json",
            { type: "application/json" },
          ),
        ],
      },
    });

    await waitFor(() => {
      expect(form.current.getValues("members")).toEqual([
        {
          name: "New Member",
          type: MemberType.CONTESTANT,
          login: "newmemberlogin",
          password: "newmemberpassword",
          ip: "192.168.0.1",
        },
      ]);
    });
  });

  it("shows toast on JSON load error", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    fireEvent.change(screen.getByTestId("member-json-file-input"), {
      target: {
        files: [new File(["{}"], "members.json", { type: "application/json" })],
      },
    });

    await waitFor(() => {
      expect(useToast().error).toHaveBeenCalled();
    });
  });

  it("opens the file pickers from the load buttons", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);
    const csvClick = jest.spyOn(
      screen.getByTestId("member-file-input"),
      "click",
    );
    const jsonClick = jest.spyOn(
      screen.getByTestId("member-json-file-input"),
      "click",
    );

    fireEvent.click(screen.getByTestId("load-members-csv-button"));
    fireEvent.click(screen.getByTestId("load-members-json-button"));

    expect(csvClick).toHaveBeenCalled();
    expect(jsonClick).toHaveBeenCalled();
  });
  const existingMember = {
    name: "Existing Member",
    type: MemberType.JUDGE,
    login: "existinglogin",
    password: "existingpassword",
    ip: "",
  };

  const loadJson = (members: object[]) =>
    fireEvent.change(screen.getByTestId("member-json-file-input"), {
      target: {
        files: [
          new File([JSON.stringify(members)], "members.json", {
            type: "application/json",
          }),
        ],
      },
    });

  it("adds loaded members to the ones in the form", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: { members: [existingMember] },
      }),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    loadJson([
      {
        name: "New Member",
        type: "CONTESTANT",
        login: "newlogin",
        password: "p",
      },
    ]);

    await waitFor(() => {
      expect(form.current.getValues("members")).toEqual([
        existingMember,
        {
          name: "New Member",
          type: MemberType.CONTESTANT,
          login: "newlogin",
          password: "p",
          ip: "",
        },
      ]);
    });
  });

  it("does not load members whose logins are already in use", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: { members: [existingMember] },
      }),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    loadJson([
      { name: "A", type: "CONTESTANT", login: "existinglogin" },
      { name: "B", type: "CONTESTANT", login: "" },
      { name: "C", type: "CONTESTANT", login: "" },
      { name: "D", type: "CONTESTANT", login: "repeated" },
      { name: "E", type: "CONTESTANT", login: "repeated" },
    ]);

    await waitFor(() => {
      expect(useToast().error).toHaveBeenCalledWith(
        "[slug].(dashboard)._common.settings.SettingsPageMembersTab.loadMembersDuplicatedLogins",
        { logins: "existinglogin, repeated" },
      );
    });
    expect(form.current.getValues("members")).toEqual([existingMember]);
  });

  it("clears all members", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>({
        defaultValues: { members: [existingMember, existingMember] },
      }),
    );
    await renderWithProviders(<SettingsPageMembersTab form={form.current} />);

    fireEvent.click(screen.getByTestId("clear-members-button"));

    expect(form.current.getValues("members")).toEqual([]);
    expect(screen.getByTestId("clear-members-button")).toBeDisabled();
  });

  it("names each member field with its column and row", async () => {
    const { result: form } = await renderHookWithProviders(() =>
      useForm<SettingsFormType>(),
    );
    const { container } = await renderWithProviders(
      <SettingsPageMembersTab form={form.current} />,
    );

    fireEvent.click(screen.getByTestId("add-member-button"));

    expect(screen.getByLabelText("Login, member 1")).toBe(
      screen.getByTestId("member-login"),
    );
    expect(screen.getByLabelText("Password, member 1")).toBe(
      screen.getByTestId("member-password"),
    );
    await expectNoA11yViolations(container);
  });
});
