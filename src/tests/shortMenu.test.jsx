import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";

const mockGetAuthContext = jest.fn();
jest.mock("@/services/auth", () => ({
  getAuthContext: (...args) => mockGetAuthContext(...args)
}));
jest.mock("@/services/session", () => ({
  endSession: jest.fn(() => Promise.resolve()),
  SESSION_END_REASON: { LOGOUT: "logout" }
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id", changeLanguage: jest.fn() } })
}));

let mockUser = { id: 1, userName: "ani", roleType: "super_admin", store: null };
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: mockUser }, jest.fn(), jest.fn()]
}));
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockUser }));
jest.mock("@/assets/logo-sidebar.png", () => "logo.png");
// Konfirmasi keluar (cek kas shift) bukan subjek tes ini.
jest.mock("@/components/layout/SignOutConfirm", () => () => null);

import { useModulesStore } from "@/state/modules";
import Sidebar from "@/components/layout/Sidebar";

const renderAt = (path) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[path]}>
        <Sidebar collapsed={false} />
      </MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => {
  localStorage.clear();
  useModulesStore.setState({ modules: null });
  mockGetAuthContext.mockReset();
  mockGetAuthContext.mockResolvedValue({
    message: "Success",
    data: {
      session: null,
      context: {
        activeTenantId: null,
        activeStoreId: null,
        activeRole: null,
        permissions: [],
        assignedStoreIds: [],
        isPlatformAdmin: false,
        reason: null
      }
    }
  });
  mockUser = { id: 1, userName: "ani", roleType: "super_admin", store: 7 };
});

const SHORT = [
  "sidebar.dashboardSuperAdmin",
  "sidebar.cashier",
  "sidebar.short.cash",
  "sidebar.short.products",
  "sidebar.short.recipes",
  "sidebar.bahanBaku",
  "sidebar.short.shopping",
  "sidebar.short.expenses",
  "sidebar.laporan",
  "sidebar.short.employees",
  "sidebar.section.pengaturan",
  "sidebar.short.showAll"
];
const labels = () =>
  Array.from(document.querySelectorAll("nav button")).map((b) => b.textContent.trim());

test("an owner starts with the daily menus only", async () => {
  renderAt("/product-list");
  await screen.findByText("sidebar.short.showAll");
  expect(labels()).toEqual(SHORT);
  expect(screen.getByText("sidebar.short.products").closest("button")).toHaveAttribute(
    "aria-current",
    "page"
  );
});

test("showing all menus is remembered per account and can be undone", async () => {
  const first = renderAt("/home");
  fireEvent.click(await screen.findByText("sidebar.short.showAll"));
  expect(screen.getByText("sidebar.section.bahanBakuPembelian")).toBeInTheDocument();
  first.unmount();

  const again = renderAt("/home");
  fireEvent.click(await screen.findByText("sidebar.short.showShort"));
  expect(labels()).toEqual(SHORT);
  again.unmount();

  localStorage.setItem("showAllMenus:1", "1");
  mockUser = { ...mockUser, id: 2 };
  renderAt("/home");
  expect(await screen.findByText("sidebar.short.showAll")).toBeInTheDocument();
});

test("a module that is off does not come back through the short menu", async () => {
  useModulesStore.setState({ modules: ["finance"] });
  renderAt("/home");
  await screen.findByText("sidebar.short.showAll");
  expect(labels()).not.toContain("sidebar.short.recipes");
  expect(labels()).not.toContain("sidebar.short.shopping");
  expect(labels()).toContain("sidebar.short.expenses");
});

test.each([
  ["platform account", { id: 1, roleType: "super_admin", store: null }],
  ["cashier", { id: 3, roleType: "kasir", store: 7 }],
  [
    "account with its own menu list",
    { id: 4, roleType: "admin", store: 7, accessMenu: [{ menu: "/product-list", view: true }] }
  ]
])("%s keeps its menu", async (_, user) => {
  mockUser = user;
  renderAt("/home");
  await screen.findByText("sidebar.support");
  expect(screen.queryByText(/sidebar\.short\./)).toBeNull();
});

test("a missed mouseleave does not leave the menu open over the page", async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/home"]}>
        <Sidebar collapsed />
        <main>isi</main>
      </MemoryRouter>
    </QueryClientProvider>
  );
  const aside = document.querySelector("aside");
  fireEvent.mouseEnter(aside);
  expect(aside.className).toMatch("w-64");
  fireEvent.mouseMove(screen.getByText("isi"));
  expect(aside.className).not.toMatch("w-64");
});
