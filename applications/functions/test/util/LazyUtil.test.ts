import { lazy } from "@/util/LazyUtil";

describe("lazy", () => {
  it("creates the value on the first call only", () => {
    const create = jest.fn(() => ({ id: 1 }));
    const get = lazy(create);

    expect(create).not.toHaveBeenCalled();
    const first = get();
    expect(get()).toBe(first);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("caches falsy values", () => {
    const create = jest.fn(() => undefined);
    const get = lazy(create);

    get();
    get();

    expect(create).toHaveBeenCalledTimes(1);
  });

  it("creates again after a failure", () => {
    const create = jest
      .fn()
      .mockImplementationOnce(() => {
        throw new Error("missing env");
      })
      .mockReturnValue("value");
    const get = lazy(create);

    expect(() => get()).toThrow("missing env");
    expect(get()).toBe("value");
  });
});
