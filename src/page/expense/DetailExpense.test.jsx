import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import DetailExpense from "./DetailExpense";
import { getExpenseById } from "@/services/expense";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "id" } }),
  initReactI18next: { type: "3rdParty", init: () => {} }
}));
jest.mock("@/lib/locale", () => ({ dateLocale: () => "id-ID" }));
jest.mock("@/components/ui/PageHeader", () => {
  const PageHeader = ({ description }) => <p>{description}</p>;
  return PageHeader;
});
jest.mock("@/services/expense", () => ({
  getExpenseById: jest.fn(),
  markExpensePaid: jest.fn(),
  markExpenseUnpaid: jest.fn()
}));
jest.mock("@/services/employee", () => ({ getEmployeeById: jest.fn() }));

test("the expense date is a day without a clock time; created keeps its time", async () => {
  getExpenseById.mockResolvedValue({
    data: {
      id: 5,
      expenseNumber: "EXP-1",
      description: "TES gas cabang",
      amount: 22000,
      status: "approved",
      date: "2026-12-27",
      createdAt: "2026-12-27T15:41:00.000Z",
      updatedAt: "2026-12-27T15:41:00.000Z"
    }
  });
  const { container } = render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={["/detail-expense?id=5"]}>
        <DetailExpense />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await waitFor(() => expect(screen.getByText("27 Desember 2026")).toBeTruthy());
  // Only created and updated show a clock.
  expect(container.textContent.match(/pukul/g)).toHaveLength(2);
});
