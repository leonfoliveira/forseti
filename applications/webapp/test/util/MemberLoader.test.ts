import Papa from "papaparse";

import { MemberType } from "@/domain/enumerate/MemberType";
import { MemberLoader } from "@/util/MemberLoader";

describe("MemberLoader", () => {
  it("rejects on parse errors", async () => {
    const parse = jest
      .spyOn(Papa, "parse")
      .mockImplementation((_file, config) => {
        (config as any).error?.(new Error("Parse error"), _file as never);
        return undefined as never;
      });

    const file = new File(["csv"], "members.csv");
    await expect(MemberLoader.loadFromCsv(file)).rejects.toThrow();
    parse.mockRestore();
  });

  it("rejects on parse complete with errors", async () => {
    const parse = jest
      .spyOn(Papa, "parse")
      .mockImplementation((_file, config) => {
        (config as any).complete?.(
          {
            data: [],
            errors: [new Error("Parse complete error")],
            meta: {} as never,
          },
          _file as never,
        );
        return undefined as never;
      });

    const file = new File(["csv"], "members.csv");
    await expect(MemberLoader.loadFromCsv(file)).rejects.toThrow();
    parse.mockRestore();
  });

  it("loads with default values for missing fields", async () => {
    const data = ",,,,\n";
    const file = new File([data], "members.csv");
    const members = await MemberLoader.loadFromCsv(file);
    expect(members).toEqual([
      {
        name: "",
        type: "",
        login: "",
        password: "",
        ip: "",
      },
    ]);
  });

  it("loads multiple members correctly", async () => {
    const data = "John Doe,ADMIN,johndoe,password123,127.0.0.1\n";
    const file = new File([data], "members.csv");
    const members = await MemberLoader.loadFromCsv(file);
    expect(members).toEqual([
      {
        name: "John Doe",
        type: MemberType.ADMIN,
        login: "johndoe",
        password: "password123",
        ip: "127.0.0.1",
      },
    ]);
  });

  it("should load empty type on invalid fields", async () => {
    const data = ",INVALID,,,\n,ROOT,,,";
    const file = new File([data], "members.csv");
    const members = await MemberLoader.loadFromCsv(file);
    expect(members).toEqual([
      {
        name: "",
        type: "",
        login: "",
        password: "",
        ip: "",
      },
      {
        name: "",
        type: "",
        login: "",
        password: "",
        ip: "",
      },
    ]);
  });

  describe("loadFromJson", () => {
    it("loads members from an array of objects", async () => {
      const file = new File(
        [
          JSON.stringify([
            {
              name: "John Doe",
              type: "ADMIN",
              login: "johndoe",
              password: "password123",
              ip: "127.0.0.1",
            },
            { name: "Jane Doe", type: "CONTESTANT", login: "janedoe" },
          ]),
        ],
        "members.json",
      );

      const members = await MemberLoader.loadFromJson(file);

      expect(members).toEqual([
        {
          name: "John Doe",
          type: MemberType.ADMIN,
          login: "johndoe",
          password: "password123",
          ip: "127.0.0.1",
        },
        {
          name: "Jane Doe",
          type: MemberType.CONTESTANT,
          login: "janedoe",
          password: "",
          ip: "",
        },
      ]);
    });

    it("loads empty values for invalid fields", async () => {
      const file = new File(
        [
          JSON.stringify([
            { name: 1, type: "ROOT", login: null, password: true, ip: [] },
            { type: "INVALID" },
          ]),
        ],
        "members.json",
      );

      const members = await MemberLoader.loadFromJson(file);

      const empty = { name: "", type: "", login: "", password: "", ip: "" };
      expect(members).toEqual([empty, empty]);
    });

    it("rejects when the file cannot be read", async () => {
      const readAsText = jest
        .spyOn(FileReader.prototype, "readAsText")
        .mockImplementation(function (this: FileReader) {
          this.onerror?.(new ProgressEvent("error") as never);
        });

      const file = new File(["[]"], "members.json");
      await expect(MemberLoader.loadFromJson(file)).rejects.toThrow();
      readAsText.mockRestore();
    });

    it("rejects invalid JSON", async () => {
      const file = new File(["not json"], "members.json");
      await expect(MemberLoader.loadFromJson(file)).rejects.toThrow();
    });

    it.each([[{}], [[1]], [[null]], [["member"]]])(
      "rejects %j, which is not an array of objects",
      async (data) => {
        const file = new File([JSON.stringify(data)], "members.json");
        await expect(MemberLoader.loadFromJson(file)).rejects.toThrow();
      },
    );
  });
});
