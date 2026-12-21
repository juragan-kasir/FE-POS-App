/* global __dirname */
// ENT-4 (DR-34): the modules a business owns (set in the Console) decide the
// menus for every role: hidden from the sidebar and ⌘K, "Fitur belum aktif" by
// URL, and gone at once when the API answers 403 MODULE_DISABLED.
import fs from "fs";
import path from "path";
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { AxiosError } from "axios";
import { axiosInstance } from "@/services/index";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider, focusManager } from "react-query";
import { MODULE_MENUS, filterCategoriesByModules, isModuleOn } from "@/lib/modules";
import { moduleOfPage } from "@/utils/pageAccess";
import {
  navCategories,
  sidebarMenuAdmin,
  sidebarMenuCashier,
  sidebarMenuSuperAdmin,
  sidebarMenuUser
} from "@/utils/sidebar-menu";
import { getLeafItemsGrouped } from "@/page/role/rolePermissions";
import { useModulesStore } from "@/state/modules";

Element.prototype.scrollIntoView = jest.fn();
jest.mock("@/utils/endpoints", () => ({ ENDPOINT: { BASE_URL: "http://api.test" } }));

const mockGetAuthContext = jest.fn();
jest.mock("@/services/auth", () => ({ getAuthContext: () => mockGetAuthContext() }));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, o) => o?.defaultValue ?? k,
    i18n: { language: "id", changeLanguage: jest.fn() }
  })
}));
const mockOwner = { id: 1, userName: "ani", roleType: "super_admin", store: 5 };
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: mockOwner }, jest.fn(), jest.fn()]
}));
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockOwner }));
jest.mock("@/contexts/StoreContext", () => ({
  useStore: () => ({ activeStoreId: 5, setActiveStore: jest.fn() })
}));
jest.mock("@/queries/useLocations", () => ({ useLocations: () => ({ data: { data: [] } }) }));
jest.mock("@/assets/logo-sidebar.png", () => "logo.png");
jest.mock("@/components/layout/Header", () => () => null);
jest.mock("@/components/layout/SignOutConfirm", () => () => null);
jest.mock("@/components/organism/FloatingTourButton", () => () => null);
jest.mock("@/components/ui/OfflineIndicator", () => ({ OfflineBanner: () => null }));

import DashboardLayout from "@/components/layout/DashboardLayout";
import CommandPalette from "@/components/layout/CommandPalette";

const ALL = Object.keys(MODULE_MENUS);
const without = (...off) => ALL.filter((m) => !off.includes(m));
const context = (modules) => ({ data: { context: { permissions: [], modules } } });
const TITLE = "error.moduleDisabledTitle";

const renderAt = (url) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>
        <Routes>
          <Route element={<DashboardLayout />}>
            <Route path="*" element={<div>isi halaman</div>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

beforeEach(() => {
  mockGetAuthContext.mockReset();
  mockGetAuthContext.mockResolvedValue(context(ALL));
  act(() => useModulesStore.setState({ modules: null }));
});

describe("daftar modul", () => {
  const leaves = (menu) => getLeafItemsGrouped(menu).flatMap((g) => g.items.map((i) => i.href));
  const hrefs = [sidebarMenuSuperAdmin, sidebarMenuAdmin, sidebarMenuCashier, sidebarMenuUser]
    .flatMap(leaves)
    .concat(
      navCategories.super_admin.flatMap((c) =>
        c.sections.flatMap((x) => x.items.map((i) => i.href))
      )
    );

  test("tiap menu modul ada di sidebar, dan satu menu hanya milik satu modul", () => {
    const mapped = Object.values(MODULE_MENUS).flat();
    expect(mapped.filter((h) => !hrefs.includes(h))).toEqual([]);
    expect(new Set(mapped).size).toBe(mapped.length);
  });

  test("menu di luar modul adalah menu inti yang sudah disepakati", () => {
    const mapped = new Set(Object.values(MODULE_MENUS).flat());
    expect([...new Set(hrefs)].filter((h) => !mapped.has(h)).sort()).toEqual([
      "/backup",
      "/best-selling",
      "/cash-register/current",
      "/cash-register/xz-report",
      "/category-list",
      "/dashboard-admin",
      "/dashboard-super-admin",
      "/dashboard-user",
      "/home",
      "/invoice-page",
      "/location-list",
      "/product-list",
      "/report/daily",
      "/report/sales",
      "/role-management",
      "/tax-list",
      "/type-payment-list",
      "/user-list"
    ]);
  });

  test("tiap halaman aplikasi masuk modul yang benar atau tetap inti", () => {
    const dir = path.resolve(__dirname, "../routes");
    const pages = fs
      .readdirSync(dir)
      .flatMap((f) =>
        [...fs.readFileSync(path.join(dir, f), "utf8").matchAll(/<Route\s+path="([^"]+)"/g)].map(
          (m) => m[1].replace(/:\w+/g, "7")
        )
      );
    const core = pages.filter((p) => !moduleOfPage(p));
    // A new page of a module must be added to MODULE_PAGES or SUBPAGES.
    expect(
      core.filter((p) =>
        /member|promo|bundle|discount|stock|goods|suppl|purchase|table|reserv|waiter|kitchen|queue|qr-|bom|product(ion)-|expense|account|driver|deliver|shift|employee|depart|position|trip|overtime|sales-return|ap-|ar-|cash-flow|ingredient/.test(
          p
        )
      )
    ).toEqual([]);
    expect(moduleOfPage("/detail-promo")).toBe("promo");
    expect(moduleOfPage("/add-goods-receipt")).toBe("purchasing");
    expect(moduleOfPage("/reservation/7")).toBe("fnb.table");
    expect(moduleOfPage("/detail-product/7")).toBeNull();
  });

  test("null = tidak dibatasi; kategori yang kosong ikut hilang", () => {
    const all = navCategories.super_admin;
    expect(isModuleOn(null, "promo")).toBe(true);
    expect(filterCategoriesByModules(all, null)).toBe(all);
    const left = filterCategoriesByModules(all, []);
    const items = left.flatMap((c) => c.sections.flatMap((s) => s.items.map((i) => i.href)));
    expect(items).toContain("/product-list");
    expect(items.filter((h) => moduleOfPage(h))).toEqual([]);
    expect(left.every((c) => c.sections.every((s) => s.items.length > 0))).toBe(true);
  });
});

describe("layar owner", () => {
  test("menu modul yang mati hilang dari sidebar, yang lain tetap", async () => {
    mockGetAuthContext.mockResolvedValue(context(without("fnb.kds")));
    renderAt("/product-list");
    expect(await screen.findByText("isi halaman")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("sidebar.kitchenDisplay")).toBeNull());
    expect(screen.getByText("sidebar.qrOrders")).toBeInTheDocument();
  });

  test("⌘K tidak menawarkan halaman modul yang mati, termasuk halaman tambahnya", () => {
    act(() => useModulesStore.setState({ modules: without("promo") }));
    render(
      <MemoryRouter>
        <CommandPalette open onClose={jest.fn()} />
      </MemoryRouter>
    );
    const find = (value) =>
      fireEvent.change(screen.getByPlaceholderText("commandPalette.placeholder"), {
        target: { value }
      });
    find("discount");
    expect(screen.queryByText("/discount-list")).toBeNull();
    expect(screen.queryByText("/add-discount")).toBeNull();
    find("supplier");
    expect(screen.getByText("/add-supplier")).toBeInTheDocument();
  });

  test("URL langsung ke modul mati: layar Fitur belum aktif, bukan halamannya", async () => {
    mockGetAuthContext.mockResolvedValue(context(without("promo")));
    renderAt("/add-promo");
    expect(await screen.findByText(TITLE)).toBeInTheDocument();
    expect(screen.queryByText("isi halaman")).toBeNull();
  });

  test("daftar lama dari login tidak menampilkan layar itu sebelum data baru datang", async () => {
    let answer;
    mockGetAuthContext.mockReturnValue(new Promise((r) => (answer = r)));
    act(() => useModulesStore.setState({ modules: without("promo") }));
    renderAt("/promo-list");
    expect(screen.queryByText(TITLE)).toBeNull();
    await act(async () => answer(context(ALL)));
    expect(await screen.findByText("isi halaman")).toBeInTheDocument();
  });

  test("dinyalakan lagi di Console: berlaku saat tab kembali aktif, tanpa login ulang", async () => {
    mockGetAuthContext.mockResolvedValue(context(without("promo")));
    renderAt("/promo-list");
    expect(await screen.findByText(TITLE)).toBeInTheDocument();
    mockGetAuthContext.mockResolvedValue(context(ALL));
    await act(async () => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    focusManager.setFocused(undefined);
    expect(await screen.findByText("isi halaman")).toBeInTheDocument();
  });

  test("API menolak modul yang baru dimatikan: halamannya langsung terkunci, sesi tetap", async () => {
    renderAt("/promo-list");
    expect(await screen.findByText("isi halaman")).toBeInTheDocument();
    await waitFor(() => expect(useModulesStore.getState().modules).toEqual(ALL));
    const calls = [];
    axiosInstance.defaults.adapter = (config) => {
      calls.push(config.url);
      const data = { code: "MODULE_DISABLED", module: "promo", message: "x" };
      const response = { status: 403, statusText: "403", data, headers: {}, config };
      return Promise.reject(new AxiosError("403", "ERR", config, null, response));
    };
    await act(async () => {
      await axiosInstance.get("/promo/campaigns").catch(() => {});
    });
    expect(screen.getByText(TITLE)).toBeInTheDocument();
    expect(calls).toEqual(["/promo/campaigns"]);
  });
});
