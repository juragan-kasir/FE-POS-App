// Pages that answer the same question share one menu; the others are tabs on
// that page (audit 2026-12-28, M-2). Every page keeps its own address and its
// own permission: a tab only shows when the account has that menu.
export const MENU_TAB_GROUPS = [
  {
    i18nKey: "sidebar.cashRegister",
    tabs: [
      { href: "/cash-register/current", i18nKey: "sidebar.cashRegister" },
      { href: "/cash-register/xz-report", i18nKey: "sidebar.xzReport" }
    ]
  },
  {
    i18nKey: "sidebar.salesReports",
    tabs: [
      { href: "/report/daily", i18nKey: "sidebar.laporanHarian" },
      { href: "/report/sales", i18nKey: "sidebar.penjualan" },
      { href: "/best-selling", i18nKey: "sidebar.produkTerlaris" },
      { href: "/advanced-reporting", i18nKey: "sidebar.advancedReporting" }
    ]
  },
  {
    i18nKey: "sidebar.karyawan",
    tabs: [
      { href: "/employee-list", i18nKey: "sidebar.daftarKaryawan" },
      { href: "/user-list", i18nKey: "sidebar.daftarPengguna" }
    ]
  }
];

const groupOf = (href) => MENU_TAB_GROUPS.find((g) => g.tabs.some((tab) => tab.href === href));

const availableTabs = (group, hrefs) => group.tabs.filter((tab) => hrefs.has(tab.href));

/** One menu entry per group, at the place of its first page. */
export const mergeMenuTabs = (items) => {
  const byHref = new Map(items.map((item) => [item.href, item]));
  const done = new Set();
  return items.flatMap((item) => {
    const group = groupOf(item.href);
    const tabs = group ? availableTabs(group, byHref) : [];
    if (tabs.length < 2) return [item];
    if (done.has(group)) return [];
    done.add(group);
    const lead = byHref.get(tabs[0].href);
    return [
      {
        ...lead,
        i18nKey: group.i18nKey,
        activePaths: [...(lead.activePaths || []), ...tabs.slice(1).map((tab) => tab.href)],
        tabs,
        covers: group.tabs.map((tab) => tab.href)
      }
    ];
  });
};

export const mergeCategoryTabs = (categories) =>
  categories.map((cat) => ({
    ...cat,
    sections: (cat.sections || []).map((section) => ({
      ...section,
      items: mergeMenuTabs(section.items || [])
    }))
  }));

// The owner's cash menu opens the history instead of the open drawer.
const TAB_ALIASES = new Map([["/cash-register/history", "/cash-register/current"]]);
export const tabHrefOf = (pathname) => TAB_ALIASES.get(pathname) || pathname;

/** The tabs to show on a page, or [] when it stands alone for this account. */
export const tabsForPage = (pathname, menu) => {
  const group = groupOf(tabHrefOf(pathname));
  if (!group) return [];
  const hrefs = new Set(menu.flatMap((m) => [m, ...(m.children || [])]).map((m) => m.href));
  const tabs = availableTabs(group, hrefs);
  return tabs.length > 1 ? tabs : [];
};
