import { fireEvent, screen } from "@testing-library/react";

import { LogStepInput } from "@/app/_lib/component/form/LogStepInput";
import { renderWithProviders } from "@/test/render-with-providers";

const bounds = { floor: 1e-9, max: 1, fallback: 1e-6 };

describe("LogStepInput", () => {
  describe("step", () => {
    it.each([
      [1e-6, 1, "0.00001"],
      [1e-6, -1, "0.0000001"],
      [0.001, 1, "0.01"],
      [0.001, -1, "0.0001"],
      [0.00025, 1, "0.001"],
      [0.00025, -1, "0.0001"],
      [0.1, 1, "1"],
      [1, 1, "1"],
      [5, 1, "1"],
      [1e-9, -1, "0.000000001"],
      [1e-12, 1, "0.000000001"],
      [NaN, 1, "0.000001"],
      [0, -1, "0.000001"],
      [-3, 1, "0.000001"],
    ])("steps %p in direction %p to %p", (value, direction, expected) => {
      expect(LogStepInput.step(value, direction as 1 | -1, bounds)).toBe(
        expected,
      );
    });
  });

  it("steps by powers of ten on arrow keys and leaves other keys alone", async () => {
    const onChange = jest.fn();
    const onKeyDown = jest.fn();

    await renderWithProviders(
      <LogStepInput
        min={0}
        max={1}
        floor={1e-9}
        fallback={1e-6}
        value="0.000001"
        onChange={onChange}
        onKeyDown={onKeyDown}
        data-testid="input"
      />,
    );
    const input = screen.getByTestId("input");

    fireEvent.keyDown(input, { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith({
      target: { value: "0.00001" },
    });

    fireEvent.keyDown(input, { key: "ArrowDown" });
    expect(onChange).toHaveBeenLastCalledWith({
      target: { value: "0.0000001" },
    });

    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onKeyDown).toHaveBeenCalledTimes(3);
    expect(input).toHaveAttribute("type", "number");
    expect(input).toHaveAttribute("min", "0");
    expect(input).toHaveAttribute("max", "1");
  });
});
