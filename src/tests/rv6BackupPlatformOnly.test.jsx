import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import DashboardSuperAdmin from "@/page/dashboard-super-admin";
import { getSuperAdminDashboard } from "@/services/dashboard";
import { getAllProductTable } from "@/services/product";
import { getDatabaseBackups, getBackupSchedule } from "@/services/backup";
import {
  filterMenuByPermission,
  filterNavCategoriesByPermission,
  canAccess,
  hasMenuAccess
} from "@/utils/permission";
import { isGlobalSuperAdmin } from "@/utils/role";
import { navCategories, sidebarMenuAdmin, sidebarMenuSuperAdmin } from "@/utils/sidebar-menu";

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
  getUpcomingPayments: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/dashboard", () => ({ getSuperAdminDashboard: jest.fn() }));
jest.mock("@/services/product", () => ({ getAllProductTable: jest.fn() }));
jest.mock("@/services/backup", () => ({
  getDatabaseBackups: jest.fn(),
  getBackupSchedule: jest.fn()
}));
let mockUser = null;
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockUser }));

const flush = () => new Promise((resolve) => setTimeout(resolve, 50));

const renderPage = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <DashboardSuperAdmin />
      </MemoryRouter>
    </QueryClientProvider>
  );

const leafHrefs = (items) =>
  items.flatMap((item) => (item.children?.length ? leafHrefs(item.children) : [item.href]));

const categoryHrefs = (cats) =>
  cats.flatMap((cat) => cat.sections.flatMap((section) => leafHrefs(section.items)));

describe("RV6-11 backup is only for the global super admin", () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    getSuperAdminDashboard.mockReset();
    getAllProductTable.mockReset();
    getDatabaseBackups.mockReset();
    getBackupSchedule.mockReset();
    getSuperAdminDashboard.mockResolvedValue({
      data: { summary: { revenue: 0, orders: 0, totalMembers: 0, newMembers: 0, growth: {} } }
    });
    getAllProductTable.mockResolvedValue({ stats: { total: 3 }, pagination: { totalItems: 3 } });
    getDatabaseBackups.mockResolvedValue({ data: [{ createdAt: "2026-12-01T20:00:00Z" }] });
    getBackupSchedule.mockResolvedValue({ data: { enabled: true, cron: "0 0 * * *" } });
  });

  test("recognises only a super admin without a bound store", () => {
    expect(isGlobalSuperAdmin({ roleType: "super_admin", store: null })).toBe(true);
    expect(isGlobalSuperAdmin({ roleType: "super_admin" })).toBe(true);
    expect(isGlobalSuperAdmin({ roleType: "super_admin", store: "" })).toBe(true);
    expect(isGlobalSuperAdmin({ roleType: "super_admin", store: 7 })).toBe(false);
    expect(isGlobalSuperAdmin({ roleType: "super_admin", store: "7" })).toBe(false);
    expect(isGlobalSuperAdmin({ roleType: "admin", store: null })).toBe(false);
    expect(isGlobalSuperAdmin(null)).toBe(false);
  });

  test("stays global after StoreContext writes the chosen active store into the cookie", () => {
    sessionStorage.setItem("user", JSON.stringify({ id: 1, roleType: "super_admin", store: null }));
    expect(isGlobalSuperAdmin({ id: 1, roleType: "super_admin", store: 7 })).toBe(true);
    expect(isGlobalSuperAdmin({ id: 2, roleType: "super_admin", store: 7 })).toBe(false);
  });

  test("a store-bound super admin gets no backup card and no backup request", async () => {
    mockUser = { id: 2, roleType: "super_admin", store: 7 };
    renderPage();
    await screen.findByText("page.dashboardSuperAdmin.kpi.revenue");
    await flush();
    expect(screen.queryByText("page.dashboard.backup.title")).not.toBeInTheDocument();
    expect(getDatabaseBackups).not.toHaveBeenCalled();
    expect(getBackupSchedule).not.toHaveBeenCalled();
  });

  test("a global super admin still gets the backup card and requests", async () => {
    mockUser = { id: 1, roleType: "super_admin", store: null };
    renderPage();
    expect(await screen.findByText("page.dashboard.backup.title")).toBeInTheDocument();
    await waitFor(() => expect(getDatabaseBackups).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(getBackupSchedule).toHaveBeenCalledTimes(1));
  });

  test("a menu-scoped global account without /backup still gets no card or request", async () => {
    mockUser = {
      id: 3,
      roleType: "super_admin",
      store: null,
      accessMenuScoped: true,
      accessMenu: []
    };
    renderPage();
    await screen.findByText("page.dashboardSuperAdmin.kpi.revenue");
    await flush();
    expect(screen.queryByText("page.dashboard.backup.title")).not.toBeInTheDocument();
    expect(getDatabaseBackups).not.toHaveBeenCalled();
    expect(getBackupSchedule).not.toHaveBeenCalled();
  });

  test("a 403 on the dashboard reads as access denied, never server error", async () => {
    mockUser = { id: 2, roleType: "super_admin", store: 7 };
    getSuperAdminDashboard.mockRejectedValueOnce({ response: { status: 403, data: {} } });
    renderPage();
    expect(await screen.findByText("error.forbiddenTitle")).toBeInTheDocument();
    expect(screen.queryByText("error.internalServerError")).not.toBeInTheDocument();
  });

  test("a store-bound super admin does not get /backup in menus, categories or checks", () => {
    const user = { id: 2, roleType: "super_admin", store: 7 };
    expect(leafHrefs(filterMenuByPermission(sidebarMenuSuperAdmin, user))).not.toContain("/backup");
    expect(
      categoryHrefs(filterNavCategoriesByPermission(navCategories.super_admin, user))
    ).not.toContain("/backup");
    expect(hasMenuAccess(user, "/backup", ["view"])).toBe(false);
    expect(canAccess(user, "/backup", "view")).toBe(false);
  });

  test("a non-global admin cannot open /backup even when accessMenu grants it", () => {
    const user = {
      id: 4,
      roleType: "admin",
      store: 7,
      accessMenu: [{ menu: "/backup", view: true }]
    };
    expect(leafHrefs(filterMenuByPermission(sidebarMenuAdmin, user))).not.toContain("/backup");
    expect(hasMenuAccess(user, "/backup", ["view"])).toBe(false);
    expect(canAccess(user, "/backup", "view")).toBe(false);
  });

  test("a menu-scoped store super admin cannot open /backup even when listed", () => {
    const user = {
      id: 5,
      roleType: "super_admin",
      store: 7,
      accessMenuScoped: true,
      accessMenu: [{ menu: "/backup", view: true, read: true }]
    };
    expect(leafHrefs(filterMenuByPermission(sidebarMenuSuperAdmin, user))).not.toContain("/backup");
    expect(
      categoryHrefs(filterNavCategoriesByPermission(navCategories.super_admin, user))
    ).not.toContain("/backup");
    expect(canAccess(user, "/backup", "view")).toBe(false);
  });

  test("a global super admin keeps /backup in menus and category filters", () => {
    const user = {
      id: 1,
      roleType: "super_admin",
      store: null,
      accessMenu: [{ menu: "dashboard", read: true }]
    };
    expect(leafHrefs(filterMenuByPermission(sidebarMenuSuperAdmin, user))).toContain("/backup");
    expect(
      categoryHrefs(filterNavCategoriesByPermission(navCategories.super_admin, user))
    ).toContain("/backup");
    expect(canAccess(user, "/backup", "view")).toBe(true);
  });
});
