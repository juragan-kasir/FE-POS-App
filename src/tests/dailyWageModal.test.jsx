import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import DailyWageModal from "../page/expense/DailyWageModal";
import { getDailyWages, payDailyWages } from "@/services/expense";

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, o) => (o ? `${k}:${o.total || o.name || o.time || ""}` : k),
    i18n: { language: "id" }
  })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/expense", () => ({ getDailyWages: jest.fn(), payDailyWages: jest.fn() }));

const P = "page.expense.dailyWage";
const person = (id, name, more = {}) => ({
  id,
  name,
  dailySalary: 100000,
  clockInAt: null,
  paidAmount: null,
  ...more
});
const open = (employees, props = {}) => {
  getDailyWages.mockResolvedValue({ data: { employees } });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <DailyWageModal stores={[{ id: 6, name: "Pusat" }]} onClose={jest.fn()} {...props} />
      </QueryClientProvider>
    </MemoryRouter>
  );
};
const button = (name) =>
  screen.getByText((text) => text.replace(/\u00a0/g, " ") === name).closest("button");

beforeEach(() => jest.clearAllMocks());

test("who clocked in is ticked, half a day can be typed, who is paid is left out", async () => {
  payDailyWages.mockResolvedValue({ data: { created: 2, total: 150000 } });
  open([
    person(1, "Koki", { clockInAt: "2026-12-26T01:00:00Z" }),
    person(2, "Helper"),
    person(3, "Kasir", { clockInAt: "2026-12-26T01:00:00Z", paidAmount: 80000 })
  ]);
  await screen.findByText("Koki");
  expect(button(`${P}.save:Rp 100.000`)).toBeEnabled();

  fireEvent.change(screen.getByLabelText(`${P}.amountOf:Helper`), { target: { value: "50000" } });
  fireEvent.click(button(`${P}.save:Rp 150.000`));
  await waitFor(() => expect(payDailyWages).toHaveBeenCalledTimes(1));
  expect(payDailyWages.mock.calls[0][0]).toMatchObject({
    store: 6,
    paymentMethod: "cash",
    items: [
      { employeeId: 1, amount: 100000 },
      { employeeId: 2, amount: 50000 }
    ]
  });
});

test("nothing can be saved while nobody is ticked or an amount is empty", async () => {
  open([person(1, "Koki")]);
  await screen.findByText("Koki");
  expect(button(`${P}.saveEmpty`)).toBeDisabled();
  fireEvent.change(screen.getByLabelText(`${P}.amountOf:Koki`), { target: { value: "" } });
  expect(button(`${P}.save:Rp 0`)).toBeDisabled();
});

test("an owner of several stores chooses the store first", () => {
  open([], {
    stores: [
      { id: 6, name: "Pusat" },
      { id: 7, name: "Selatan" }
    ]
  });
  expect(screen.getByLabelText(`${P}.store`)).toBeInTheDocument();
  expect(getDailyWages).not.toHaveBeenCalled();
});

test("without daily-paid employees it says what to fill in", async () => {
  open([]);
  expect(await screen.findByText(`${P}.openEmployees`)).toHaveAttribute("href", "/employee-list");
});
