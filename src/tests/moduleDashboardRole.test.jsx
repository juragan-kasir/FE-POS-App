// DR-34 follow-up: the owner dashboard shows no figures of a module the
// business does not own, and Role Management lists no menus of it (without
// dropping the permissions already stored for those menus).
import React from "react";
import { act, render, screen } from "@testing-library/react";
import "@testing-library/jest-dom";
import KpiCards from "@/components/dashboard-super-admin/KpiCards";
import FinanceSection from "@/components/dashboard-super-admin/FinanceSection";
import OperationsSection from "@/components/dashboard-super-admin/OperationsSection";
import { MODULE_MENUS, filterGroupsByModules } from "@/lib/modules";
import { getLeafItemsGrouped, buildInitialPermissions } from "@/page/role/rolePermissions";
import { useModulesStore } from "@/state/modules";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k) => k.replace("page.dashboardSuperAdmin.", ""),
    i18n: { language: "id" }
  })
}));

const show = (modules) => {
  act(() => useModulesStore.setState({ modules }));
  const { container } = render(
    <>
      <KpiCards summary={{ orders: 1, growth: {} }} />
      <FinanceSection finance={{}} summary={{}} />
      <OperationsSection operations={{}} />
    </>
  );
  return container.textContent;
};
const FIGURES = {
  finance: ["kpi.expense", "finance.expense", "finance.expenseByCategory"],
  membership: ["kpi.members"],
  purchasing: ["kpi.ap", "finance.apPaid", "finance.apBySupplier"],
  "finance.advanced": ["kpi.ar", "finance.arByCustomer"],
  inventory: ["ops.stockValue", "ops.lowStock", "ops.lowStockItems"],
  "fnb.queue": ["ops.queue"],
  "fnb.table": ["ops.reservationsToday"],
  production: ["ops.production"]
};
const CORE = ["kpi.revenue", "kpi.orders", "kpi.netProfit", "finance.revenue", "ops.openRegisters"];
const ALL = Object.keys(MODULE_MENUS);

test("no restriction: every figure is there", () => {
  const text = show(null);
  for (const key of [...CORE, ...Object.values(FIGURES).flat()]) expect(text).toContain(key);
});

test.each(Object.entries(FIGURES))("%s off: only its figures disappear", (module, gone) => {
  const text = show(ALL.filter((m) => m !== module));
  const labels = Object.entries(FIGURES).flatMap(([m, keys]) => (m === module ? [] : keys));
  for (const key of [...CORE, ...labels]) expect(text).toContain(key);
  // "finance.expense" is also the start of "finance.expenseByCategory", etc.
  for (const key of gone) expect(text).not.toContain(key);
});

test("everything off: the core figures stay and nothing breaks", () => {
  const text = show([]);
  for (const key of CORE) expect(text).toContain(key);
  expect(screen.queryByText("finance.noAp")).toBeNull();
});

describe("Role Management", () => {
  const groups = getLeafItemsGrouped();
  const hrefs = (g) =>
    g.flatMap((x) => (x.subGroups || [x]).flatMap((s) => s.items.map((i) => i.href)));

  test("menus of a disabled module are not listed, in both matrix shapes", () => {
    const on = ALL.filter((m) => m !== "promo");
    const nested = groups.map((g) => ({ ...g, items: undefined, subGroups: [{ items: g.items }] }));
    for (const shape of [groups, nested]) {
      const shown = hrefs(filterGroupsByModules(shape, on));
      expect(shown).not.toEqual(expect.arrayContaining(["/promo-list"]));
      expect(shown).toHaveLength(hrefs(shape).length - MODULE_MENUS.promo.length);
    }
    expect(filterGroupsByModules(groups, null)).toBe(groups);
  });

  test("the stored permission of a hidden menu survives an edit", () => {
    const perms = buildInitialPermissions(groups, { "/promo-list": { view: true } }, "admin");
    expect(perms["/promo-list"].view).toBe(true);
  });
});
