import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { useForm } from "react-hook-form";
import { QueryClient, QueryClientProvider } from "react-query";
import DailyWageModal from "../page/expense/DailyWageModal";
import SalaryFields, { salaryPayload, salaryTypeOf } from "@/components/organism/SalaryFields";
import { Form } from "@/components/ui/form";
import { getDailyWages, getWeeklyWages, payWeeklyWages } from "@/services/expense";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, o) => (o ? `${k}:${o.total || o.name || o.count || o.amount || ""}` : k),
    i18n: { language: "id" }
  })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/expense", () => ({
  getDailyWages: jest.fn(),
  payDailyWages: jest.fn(),
  getWeeklyWages: jest.fn(),
  payWeeklyWages: jest.fn()
}));

const P = "page.expense.dailyWage";
const day = (date, more = {}) => ({ date, clockInAt: null, paidAmount: null, ...more });

describe("paying wages by the week", () => {
  beforeEach(async () => {
    getDailyWages.mockResolvedValue({ data: { employees: [] } });
    payWeeklyWages.mockResolvedValue({ data: { created: 3, total: 300000 } });
    getWeeklyWages.mockResolvedValue({
      data: {
        employees: [
          {
            id: 7,
            name: "Budi",
            dailySalary: 100000,
            days: [
              day("2026-12-21", { paidAmount: 100000 }),
              day("2026-12-22", { clockInAt: "2026-12-22T01:00:00Z" }),
              day("2026-12-23", { clockInAt: "2026-12-23T01:00:00Z" }),
              day("2026-12-24"),
              day("2026-12-25"),
              day("2026-12-26"),
              day("2026-12-27")
            ]
          }
        ]
      }
    });
    render(
      <MemoryRouter>
        <QueryClientProvider client={new QueryClient()}>
          <DailyWageModal stores={[{ id: 6, name: "Pusat" }]} onClose={jest.fn()} />
        </QueryClientProvider>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole("radio", { name: `${P}.modes.week` }));
    await screen.findByText("Budi");
  });

  test("clocked-in days are ticked, a paid day is locked, adding a day adds its wage", async () => {
    expect(screen.getByLabelText("Budi 2026-12-21")).toBeDisabled();
    expect(screen.getByLabelText("Budi 2026-12-22")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(`${P}.save:Rp 200.000`)).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Budi 2026-12-24"));
    fireEvent.click(screen.getByText(`${P}.save:Rp 300.000`));
    await waitFor(() => expect(payWeeklyWages).toHaveBeenCalled());
    expect(payWeeklyWages.mock.calls[0][0]).toMatchObject({
      store: 6,
      paymentMethod: "cash",
      items: [{ employeeId: 7, amount: 300000, dates: ["2026-12-22", "2026-12-23", "2026-12-24"] }]
    });
  });
});

describe("salary on the employee form", () => {
  const Harness = () => {
    const form = useForm({
      defaultValues: { salaryType: "monthly", salaryAmount: 3000000, overtimeRate: "" }
    });
    return (
      <Form {...form}>
        <SalaryFields form={form} />
        <output>{JSON.stringify(salaryPayload(form.watch()))}</output>
      </Form>
    );
  };

  test("choosing daily asks for a wage per day and sends no monthly salary", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("radio", { name: /salaryTypes.daily/ }));
    const input = screen.getByLabelText("page.employee.form.dailyWage");
    expect(input).toHaveValue("");
    fireEvent.change(input, { target: { value: "100000" } });
    expect(screen.getByRole("status")).toHaveTextContent(
      '{"monthlySalary":0,"dailySalary":100000}'
    );
  });

  test("an employee without a monthly salary opens as daily", () => {
    expect(salaryTypeOf({ monthlySalary: "0.00", dailySalary: "100000.00" })).toBe("daily");
    expect(salaryTypeOf({ monthlySalary: "3000000.00", dailySalary: "96774.19" })).toBe("monthly");
    expect(salaryTypeOf({})).toBe("monthly");
  });
});
