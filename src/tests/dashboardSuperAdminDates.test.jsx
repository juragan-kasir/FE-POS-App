import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import DashboardSuperAdmin from "@/page/dashboard-super-admin";
import { getSuperAdminDashboard } from "@/services/dashboard";

// The owner looks at one day, or at the days they pick. "Semua" used to send
// no dates, which the server reads as "this month".

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: "id" } })
}));
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: "7", activeStoreName: "Warung", setActiveStore: jest.fn() })
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: [{ id: 7, name: "Warung" }] }, isSuccess: true })
}));
jest.mock("@/services/expense", () => ({
  getAllExpenses: jest.fn(() => Promise.resolve({ data: [] })),
  getUpcomingPayments: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/backup", () => ({
  getDatabaseBackups: jest.fn(() => Promise.resolve({ data: [] })),
  getBackupSchedule: jest.fn(() => Promise.resolve({ data: null }))
}));
jest.mock("@/services/product", () => ({
  getAllProductTable: jest.fn(() => Promise.resolve({ stats: { total: 3 } }))
}));
jest.mock("@/services/dashboard", () => ({ getSuperAdminDashboard: jest.fn() }));
jest.mock("@/components/dashboard/QuickExpense", () => ({ __esModule: true, default: () => null }));
jest.mock("@/components/ui/date-picker", () => ({
  DatePicker: ({ id, date, setDate }) => (
    <input
      id={id}
      value={`${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`}
      onChange={(e) => setDate(new Date(`${e.target.value}T09:00:00`))}
    />
  )
}));

const lastQuery = () => getSuperAdminDashboard.mock.calls.at(-1)[0];
const preset = (key) =>
  screen.getByRole("button", { name: `page.dashboardSuperAdmin.preset.${key}` });
const local = (y, m, d, ...time) => new Date(y, m - 1, d, ...time).toISOString();

const open = () => {
  getSuperAdminDashboard.mockReset();
  getSuperAdminDashboard.mockResolvedValue({
    data: { summary: { growth: { revenue: 100, orders: 100 }, profitMargin: 2.8 } }
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DashboardSuperAdmin />
      </MemoryRouter>
    </QueryClientProvider>
  );
};

test("today asks for the whole of today and nothing else", async () => {
  open();
  fireEvent.click(preset("today"));
  const now = new Date();
  const day = [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  await waitFor(() =>
    expect(lastQuery()).toEqual({
      store: "7",
      startDate: local(...day),
      endDate: local(...day, 23, 59, 59, 999)
    })
  );
});

test("the picked dates are sent, both days included", async () => {
  open();
  fireEvent.click(preset("custom"));
  fireEvent.change(screen.getByLabelText("page.dashboardSuperAdmin.custom.from"), {
    target: { value: "2026-11-03" }
  });
  fireEvent.change(screen.getByLabelText("page.dashboardSuperAdmin.custom.to"), {
    target: { value: "2026-11-09" }
  });
  await waitFor(() =>
    expect(lastQuery()).toMatchObject({
      startDate: local(2026, 11, 3),
      endDate: local(2026, 11, 9, 23, 59, 59, 999)
    })
  );
});

test("an end before the start moves the start along", async () => {
  open();
  fireEvent.click(preset("custom"));
  fireEvent.change(screen.getByLabelText("page.dashboardSuperAdmin.custom.to"), {
    target: { value: "2020-02-05" }
  });
  await waitFor(() =>
    expect(lastQuery()).toMatchObject({
      startDate: local(2020, 2, 5),
      endDate: local(2020, 2, 5, 23, 59, 59, 999)
    })
  );
});

test("all really asks for everything and compares with nothing", async () => {
  open();
  expect((await screen.findAllByText("+100%")).length).toBeGreaterThan(0);
  fireEvent.click(preset("all"));
  await waitFor(() => expect(lastQuery().startDate).toBe(local(2000, 1, 1)));
  await waitFor(() => expect(screen.queryAllByText("+100%")).toHaveLength(0));
});
