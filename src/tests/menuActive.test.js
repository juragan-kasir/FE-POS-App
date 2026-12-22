/* global __dirname */
import fs from "fs";
import path from "path";
import { isMenuActive, menuHrefOf } from "@/utils/pageAccess";
import { navCategories } from "@/utils/sidebar-menu";

const activeHrefs = (role, pathname) =>
  navCategories[role]
    .flatMap((c) => c.sections.flatMap((s) => s.items))
    .filter((item) => isMenuActive(item, pathname))
    .map((item) => item.href);

test.each([
  ["/product-list", "/product-list"],
  ["/add-product", "/product-list"],
  ["/edit-member", "/member-list"],
  ["/edit-member-tier/12", "/member-tier"],
  ["/thermal-printer", "/invoice-page"],
  ["/ar-payment", "/accounts-receivable"],
  ["/stock-forecast", "/low-stock"],
  ["/report/profit-per-product", "/report/sales"]
])("%s lights up %s", (pathname, href) => {
  expect(activeHrefs("super_admin", pathname)).toContain(href);
});

test("each sidebar menu lights up itself and nothing else", () => {
  Object.keys(navCategories).forEach((role) => {
    navCategories[role]
      .flatMap((c) => c.sections.flatMap((s) => s.items))
      .forEach((item) => {
        expect([...new Set(activeHrefs(role, item.href))]).toEqual([item.href]);
      });
  });
});

test("Produk & Promo sits right below Membership & SDM", () => {
  ["super_admin", "admin"].forEach((role) => {
    const ids = navCategories[role].map((c) => c.id);
    expect(ids.indexOf("produk")).toBe(ids.indexOf("membershipSdm") + 1);
  });
});

test("sidebar buttons fill the row", () => {
  const src = fs.readFileSync(path.resolve(__dirname, "../components/layout/Sidebar.jsx"), "utf8");
  const buttons = src.match(/className=\{?[`"](?:nav-btn )?group relative flex [^\n]*/g);
  expect(buttons.length).toBeGreaterThanOrEqual(3);
  buttons.forEach((b) => expect(b).toMatch(/\bw-full\b/));
});

test("a page without a menu maps to itself", () => {
  expect(menuHrefOf("/nowhere")).toBe("/nowhere");
});
