import { BookOpen } from "lucide-react";

// What a small shop opens every day (audit 2026-12-28, M-1). Everything else
// stays one click away behind "Semua menu".
const SHORT_MENU = [
  { href: "/home", i18nKey: "sidebar.cashier" },
  { href: "/cash-register/current", i18nKey: "sidebar.short.cash" },
  { href: "/product-list", i18nKey: "sidebar.short.products" },
  { href: "/bom", i18nKey: "sidebar.short.recipes", icon: BookOpen },
  { href: "/ingredient", i18nKey: "sidebar.bahanBaku" },
  { href: "/purchase-order", i18nKey: "sidebar.short.shopping" },
  { href: "/expense", i18nKey: "sidebar.short.expenses" },
  { href: "/report/daily", i18nKey: "sidebar.laporan" },
  { href: "/employee-list", i18nKey: "sidebar.short.employees" }
];

export const SETTINGS_CATEGORY = "pengaturan";

/** Only menus this account already has: permission and module rules stay. */
export const pickShortMenu = (posItems, categories) => {
  const available = new Map(
    [
      ...posItems,
      ...categories.flatMap((c) => (c.sections || []).flatMap((s) => s.items || []))
    ].flatMap((item) =>
      // A merged menu answers for its whole group, so an account without the
      // first page still gets the entry (it opens the tab it does have).
      (item.covers || [item.href]).map((href) => [href, item])
    )
  );
  return SHORT_MENU.filter(({ href }) => available.has(href)).map((item) => ({
    ...available.get(item.href),
    ...item,
    href: available.get(item.href).href
  }));
};

const keyOf = (userId) => `showAllMenus:${userId}`;

export const readShowAllMenus = (userId) => {
  try {
    return localStorage.getItem(keyOf(userId)) === "1";
  } catch {
    return false;
  }
};

export const saveShowAllMenus = (userId, value) => {
  try {
    localStorage.setItem(keyOf(userId), value ? "1" : "0");
  } catch {
    // Storage blocked: the choice lasts until the page reloads.
  }
};
