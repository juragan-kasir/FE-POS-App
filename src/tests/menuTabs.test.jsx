/* eslint-disable no-undef */
import fs from "fs";
import path from "path";
import React from "react";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k) => k, i18n: { language: "id" } })
}));
let mockUser;
jest.mock("@/hooks/useUserSession", () => ({ useUserSession: () => mockUser }));

import MenuTabs from "@/components/ui/MenuTabs";
import { mergeCategoryTabs, mergeMenuTabs } from "@/lib/menu-tabs";
import { pickShortMenu } from "@/lib/short-menu";
import { useModulesStore } from "@/state/modules";
import { isMenuActive } from "@/utils/pageAccess";
import { navCategories } from "@/utils/sidebar-menu";

const owner = { id: 1, roleType: "super_admin" };
const initialModules = useModulesStore.getState().modules;
beforeEach(() => {
  mockUser = owner;
  useModulesStore.setState({ modules: initialModules });
});

const renderAt = (path) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <MenuTabs />
    </MemoryRouter>
  );
const tabHrefs = () => screen.queryAllByRole("link").map((link) => link.getAttribute("href"));
const hrefsOf = (categories) =>
  categories.flatMap((c) => c.sections.flatMap((s) => s.items.map((i) => i.href)));

test.each([
  ["/cash-register/xz-report", ["/cash-register/current", "/cash-register/xz-report"]],
  ["/report/sales", ["/report/daily", "/report/sales", "/best-selling", "/advanced-reporting"]],
  ["/user-list", ["/employee-list", "/user-list"]]
])("%s shows its sibling pages as tabs", (path, expected) => {
  renderAt(path);
  expect(tabHrefs()).toEqual(expected);
  expect(screen.getByRole("link", { current: "page" })).toHaveAttribute("href", path);
});

test.each([
  "cash-register/CashRegisterHistory",
  "cash-register/CashRegisterCurrent",
  "cash-register/XZReport",
  "report/DailyReport",
  "report/SalesReportPage",
  "report/BestSellingReportPage",
  "advanced-reporting/AdvancedReporting",
  "employee/EmployeeList",
  "user/AdminList"
])("%s renders the tabs, so no merged page is unreachable", (page) => {
  const source = fs.readFileSync(path.resolve(__dirname, `../page/${page}.jsx`), "utf8");
  expect(source).toContain("<MenuTabs />");
});

test("the cash history, where the owner's cash menu lands, still leads to X/Z", () => {
  renderAt("/cash-register/history");
  expect(tabHrefs()).toEqual(["/cash-register/current", "/cash-register/xz-report"]);
  expect(screen.getByRole("link", { current: "page" })).toHaveAttribute(
    "href",
    "/cash-register/current"
  );
});

test("other pages have no tabs", () => {
  renderAt("/product-list");
  expect(tabHrefs()).toEqual([]);
});

test("a tab the account may not open is not shown", () => {
  mockUser = {
    id: 2,
    roleType: "user",
    accessMenu: [
      { menu: "/report/sales", access: ["view"] },
      { menu: "/best-selling", access: ["view"] }
    ]
  };
  renderAt("/report/sales");
  expect(tabHrefs()).not.toContain("/report/daily");
  expect(tabHrefs()).not.toContain("/advanced-reporting");
});

test("a cashier who only has the cash menu sees no tabs", () => {
  mockUser = { id: 3, roleType: "kasir" };
  renderAt("/cash-register/current");
  expect(tabHrefs()).toEqual([]);
});

test("the sidebar lists each group once and keeps it lit on every tab", () => {
  const hrefs = hrefsOf(mergeCategoryTabs(navCategories.super_admin));
  expect(hrefs).toEqual(
    expect.arrayContaining(["/report/daily", "/employee-list", "/report/cash-flow"])
  );
  ["/report/sales", "/best-selling", "/advanced-reporting", "/user-list"].forEach((href) =>
    expect(hrefs).not.toContain(href)
  );
  const [report] = mergeMenuTabs([{ href: "/report/daily" }, { href: "/best-selling" }]);
  expect(isMenuActive(report, "/best-selling")).toBe(true);
});

test("a page left alone in its group keeps its own name", () => {
  const only = { href: "/user-list", i18nKey: "sidebar.daftarPengguna" };
  expect(mergeMenuTabs([only])).toEqual([only]);
});

test("the short menu keeps reports for an account without the daily one", () => {
  const short = pickShortMenu([], mergeCategoryTabs(navCategories.admin));
  expect(short.find((i) => i.i18nKey === "sidebar.laporan")).toMatchObject({
    href: "/report/sales"
  });
});
