import { mock } from "jest-mock-extended";

import { LocalStorageKeyValueRepository } from "@/infrastructure/localstorage/LocalStorageKeyValueRepository";
import { Logger } from "@/port/output/logger/Logger";

describe("LocalStorageKeyValueRepository", () => {
  const repository = new LocalStorageKeyValueRepository(mock<Logger>());

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("stores and retrieves JSON values", () => {
    const value = { key: "value", count: 3 };

    repository.set("settings", value);

    expect(localStorage.getItem("settings")).toBe(JSON.stringify(value));
    expect(repository.get<typeof value>("settings")).toEqual(value);
  });

  it("retrieves falsy JSON values", () => {
    repository.set("flag", false);

    expect(repository.get("flag")).toBe(false);
  });

  it("returns undefined for a missing key", () => {
    expect(repository.get("missing")).toBeUndefined();
  });

  it("returns undefined for a corrupted value", () => {
    localStorage.setItem("settings", "{not json");

    expect(repository.get("settings")).toBeUndefined();
  });

  it("removes a stored key", () => {
    repository.set("settings", { enabled: true });

    repository.delete("settings");

    expect(localStorage.getItem("settings")).toBeNull();
  });

  it.each([
    ["getItem", () => repository.get("settings")],
    ["setItem", () => repository.set("settings", true)],
    ["removeItem", () => repository.delete("settings")],
  ] as const)("does not throw when %s fails", (method, action) => {
    jest.spyOn(Storage.prototype, method).mockImplementation(() => {
      throw new DOMException("Storage unavailable", "SecurityError");
    });

    expect(action).not.toThrow();
  });
});
