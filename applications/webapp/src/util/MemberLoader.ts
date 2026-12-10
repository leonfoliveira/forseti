import Papa from "papaparse";

import { SettingsFormType } from "@/app/[slug]/(dashboard)/_common/settings/SettingsForm";
import { MemberType } from "@/domain/enumerate/MemberType";

type Member = SettingsFormType["members"][number];

/**
 * Utility class for loading members from a CSV or JSON file.
 * A CSV file has one member per line, as name,type,login,password,ip.
 * A JSON file is an array of objects with the name, type, login, password and
 * ip keys.
 * The type should be one of the values defined in the MemberType enumeration,
 * except for MemberType.ROOT. Missing or invalid values are loaded as empty
 * strings, for the form to report them.
 */
export class MemberLoader {
  /**
   * Load members from a CSV file and return them as an array of member objects.
   *
   * @param file The CSV file to load members from.
   * @returns A promise that resolves to an array of member objects.
   * @throws An error if the CSV file contains errors or fails to parse.
   */
  static async loadFromCsv(file: File): Promise<SettingsFormType["members"]> {
    return new Promise((resolve, reject) => {
      Papa.parse(file, {
        complete(results) {
          const data = results.data as string[][];
          const errors = results.errors;

          if (errors.length > 0) {
            return reject(new Error("CSV file contains errors"));
          }

          resolve(
            data.map(([name, type, login, password, ip]) =>
              MemberLoader.toMember({ name, type, login, password, ip }),
            ),
          );
        },
        error() {
          reject(new Error("Failed to parse CSV file"));
        },
        skipEmptyLines: true,
      });
    });
  }

  /**
   * Load members from a JSON file and return them as an array of member objects.
   *
   * @param file The JSON file to load members from.
   * @returns A promise that resolves to an array of member objects.
   * @throws An error if the file is not valid JSON or not an array of objects.
   */
  static async loadFromJson(file: File): Promise<SettingsFormType["members"]> {
    const data: unknown = JSON.parse(await MemberLoader.readText(file));

    if (
      !Array.isArray(data) ||
      data.some((item) => typeof item !== "object" || item === null)
    ) {
      throw new Error("JSON file must be an array of objects");
    }

    return data.map((item: Record<string, unknown>) =>
      MemberLoader.toMember(item),
    );
  }

  private static readText(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error("Failed to read JSON file"));
      reader.readAsText(file);
    });
  }

  private static toMember(values: Record<string, unknown>): Member {
    const text = (value: unknown) => (typeof value === "string" ? value : "");

    const type = text(values.type);
    const isValidType = Object.keys(MemberType)
      .filter((it) => it !== MemberType.ROOT)
      .includes(type);

    return {
      name: text(values.name),
      type: (isValidType ? type : "") as MemberType,
      login: text(values.login),
      password: text(values.password),
      ip: text(values.ip),
    };
  }
}
