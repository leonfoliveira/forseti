import type { ParseKeys } from "i18next";

const VALUES_SEPARATOR = "?";

/**
 * Form errors carry a single message string, the i18n key to show. These
 * helpers add interpolation values to it, after a `?` (which keys never have).
 */
export class FormErrorMessage {
  static encode(id: ParseKeys, values: Record<string, string>): string {
    return `${id}${VALUES_SEPARATOR}${new URLSearchParams(values).toString()}`;
  }

  static decode(message: string): {
    id: ParseKeys;
    values?: Record<string, string>;
  } {
    const index = message.indexOf(VALUES_SEPARATOR);
    if (index === -1) {
      return { id: message as ParseKeys };
    }
    return {
      id: message.slice(0, index) as ParseKeys,
      values: Object.fromEntries(new URLSearchParams(message.slice(index + 1))),
    };
  }
}
