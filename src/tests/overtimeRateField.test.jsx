import React from "react";
import { readFileSync } from "fs";
import { join } from "path";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { Form } from "@/components/ui/form";
import OvertimeRateField from "@/components/organism/OvertimeRateField";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, o) => (o?.amount ? `${key} ${o.amount}` : key) })
}));

const LABEL = "page.employee.form.overtimeRate";

const Harness = ({ onSubmit, dailySalary, overtimeRate = "" }) => {
  const form = useForm({ defaultValues: { overtimeRate } });
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <OvertimeRateField control={form.control} dailySalary={dailySalary} />
        <button type="submit">save</button>
      </form>
    </Form>
  );
};

const save = async (onSubmit) => {
  fireEvent.click(screen.getByText("save"));
  await waitFor(() => expect(onSubmit).toHaveBeenCalled());
  return onSubmit.mock.calls[0][0].overtimeRate;
};

test("typed rate is shown with thousands and saved as plain digits", async () => {
  const onSubmit = jest.fn();
  render(<Harness onSubmit={onSubmit} dailySalary={80000} />);
  const input = screen.getByLabelText(LABEL);
  fireEvent.change(input, { target: { value: "Rp 15.000" } });
  expect(input.value).toBe("15.000");
  expect(await save(onSubmit)).toBe("15000");
});

test("an existing rate can be cleared again", async () => {
  const onSubmit = jest.fn();
  render(<Harness onSubmit={onSubmit} overtimeRate="12500" />);
  const input = screen.getByLabelText(LABEL);
  expect(input.value).toBe("12.500");
  fireEvent.change(input, { target: { value: "" } });
  expect(await save(onSubmit)).toBe("");
});

test("empty rate shows the automatic amount: daily salary ÷ 8", () => {
  render(<Harness onSubmit={jest.fn()} dailySalary={80000} />);
  expect(screen.queryByText(/overtimeRateAuto.*10\.000/)).not.toBeNull();
});

test.each(["AddEmployee", "EditEmployee"])("%s has the field and its form value", (page) => {
  const source = readFileSync(join("src/page/employee", `${page}.jsx`), "utf8");
  expect(source).toContain("<SalaryFields");
  expect(source).toContain("overtimeRate: z.string()");
});

test("the shared salary fields include the overtime rate", () => {
  const source = readFileSync("src/components/organism/SalaryFields.jsx", "utf8");
  expect(source).toContain("<OvertimeRateField");
});
