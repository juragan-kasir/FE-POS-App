import React, { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { DecimalInput } from "@/components/ui/decimal-input";
import { withTableWord } from "@/utils/tableLabel";

const Field = ({ initial = 0, max = Infinity, onNumber }) => {
  const [qty, setQty] = useState(initial);
  return (
    <DecimalInput
      aria-label="qty"
      value={qty}
      onChange={(n) => {
        const next = Math.min(n, max);
        setQty(next);
        onNumber?.(next);
      }}
    />
  );
};
// One change event per key press, the way a person types.
const type = (text) => {
  const input = screen.getByLabelText("qty");
  [...text].forEach((ch) => fireEvent.change(input, { target: { value: input.value + ch } }));
  return input;
};

test.each([
  ["2,5", "2,5", 2.5],
  ["2.5", "2,5", 2.5],
  ["0,35", "0,35", 0.35],
  ["1,05", "1,05", 1.05],
  ["12", "12", 12],
  ["1a2", "12", 12]
])("typing %s keeps %s and reports %s", (typed, shown, number) => {
  const onNumber = jest.fn();
  render(<Field onNumber={onNumber} />);
  expect(type(typed)).toHaveValue(shown);
  expect(onNumber).toHaveBeenLastCalledWith(number);
});

test("a number set from outside is shown, and can be emptied", () => {
  render(<Field initial="2.5000" />);
  const input = screen.getByLabelText("qty");
  expect(input).toHaveValue("2,5");
  fireEvent.change(input, { target: { value: "" } });
  expect(input).toHaveValue("");
});

test("a quantity above the remaining one falls back to the remaining one", () => {
  render(<Field max={7.5} />);
  expect(type("9")).toHaveValue("7,5");
});

test("a table called Meja 1 is not called Meja Meja 1", () => {
  const t = () => "Meja";
  expect(withTableWord("Meja 1", t)).toBe("Meja 1");
  expect(withTableWord("5", t)).toBe("Meja 5");
  expect(withTableWord("Mejaku", t)).toBe("Meja Mejaku");
});
