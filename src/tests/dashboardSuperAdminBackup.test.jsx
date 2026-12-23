import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import DashboardSuperAdmin from "@/page/dashboard-super-admin";
import { getSuperAdminDashboard } from "@/services/dashboard";
import { getAllProductTable } from "@/services/product";
import { getDatabaseBackups } from "@/services/backup";

// Owners land on /dashboard-super-admin (getDashboardHref), so the backup
// status card has to live there, not only on /dashboard-admin.

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, opts) => (opts && typeof opts.defaultValue === "string" ? opts.defaultValue : k),
    i18n: { language: "id" }
  })
}));
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: "7", setActiveStore: jest.fn() })
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: [{ id: 7, name: "Toko A" }] }, isSuccess: true })
}));
jest.mock("@/services/expense", () => ({
  getAllExpenses: jest.fn(() => Promise.resolve({ data: [] })),
  getUpcomingPayments: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/dashboard", () => ({ getSuperAdminDashboard: jest.fn() }));
jest.mock("@/services/product", () => ({ getAllProductTable: jest.fn() }));
jest.mock("@/services/backup", () => ({
  getDatabaseBackups: jest.fn(),
  getBackupSchedule: jest.fn(() => Promise.resolve({ data: { enabled: true } }))
}));
let mockUser = null;
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockUser }));

const renderPage = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <DashboardSuperAdmin />
      </MemoryRouter>
    </QueryClientProvider>
  );

describe("Super admin dashboard — backup status", () => {
  beforeEach(() => {
    localStorage.clear();
    getSuperAdminDashboard.mockResolvedValue({
      data: { summary: { revenue: 0, orders: 0, totalMembers: 0, newMembers: 0, growth: {} } }
    });
    getAllProductTable.mockResolvedValue({ stats: { total: 3 }, pagination: { totalItems: 3 } });
    getDatabaseBackups.mockReset();
    getDatabaseBackups.mockResolvedValue({ data: [{ createdAt: "2026-12-01T20:00:00Z" }] });
  });

  test("shows the last backup to an owner", async () => {
    mockUser = { roleType: "super_admin" };
    renderPage();
    expect(await screen.findByText("page.dashboard.backup.title")).toBeInTheDocument();
    expect(screen.getByText("page.dashboard.backup.scheduled")).toBeInTheDocument();
  });

  test("hides it from a menu-scoped account without /backup", async () => {
    mockUser = { roleType: "super_admin", accessMenuScoped: true, accessMenu: [] };
    renderPage();
    await screen.findByText("page.dashboardSuperAdmin.kpi.revenue");
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByText("page.dashboard.backup.title")).not.toBeInTheDocument();
    expect(getDatabaseBackups).not.toHaveBeenCalled();
  });
});
