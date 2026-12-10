import { FormErrorMessage } from "@/util/FormErrorMessage";

describe("FormErrorMessage", () => {
  it("decodes a message without values", () => {
    expect(FormErrorMessage.decode("brand")).toEqual({ id: "brand" });
  });

  it("round-trips a message with values", () => {
    const message = FormErrorMessage.encode("brand", {
      names: "1.in, a&b=c?, é",
    });

    expect(message.startsWith("brand?")).toBe(true);
    expect(FormErrorMessage.decode(message)).toEqual({
      id: "brand",
      values: { names: "1.in, a&b=c?, é" },
    });
  });
});
