// DR-34 (BR-ENT-005/006): menu mana yang dimiliki usaha ini, diatur di Console.
// Kunci modul + href = kontrak dengan BE `utils/moduleCatalog.js` (vertikal
// fnb). Href yang tidak terdaftar = menu inti, selalu tampil.
// Siapa yang boleh memakai menu yang menyala tetap diatur Role Management.
export const MODULE_MENUS = {
  "fnb.table": ["/table-list", "/reservation"],
  "fnb.qr": ["/qr-order-management", "/waiter-request"],
  "fnb.kds": ["/kitchen-display"],
  "fnb.queue": ["/queue-list"],
  "sales.return": ["/sales-return"],
  promo: ["/bundle", "/discount-list", "/promo-list"],
  membership: ["/member-tier", "/member-list"],
  inventory: [
    "/ingredient-category",
    "/ingredient",
    "/stock-opname",
    "/stock-adjustment",
    "/stock-transfer",
    "/stock-history",
    "/low-stock"
  ],
  production: ["/bom", "/production-order"],
  "multiStore.pricing": ["/price-list-template"],
  purchasing: [
    "/supplier-category",
    "/supplier",
    "/supplier-score-list",
    "/purchase-order",
    "/goods-receipt",
    "/goods-request",
    "/purchase-return",
    "/ap-dashboard",
    "/purchase-payment"
  ],
  finance: ["/expense-category", "/expense", "/report/cash-flow"],
  "finance.advanced": [
    "/accounting",
    "/accounts-receivable",
    "/advanced-reporting",
    "/report/settings"
  ],
  delivery: ["/delivery-orders", "/driver-list"],
  hr: ["/employee-list", "/shift-template-list", "/shift-list", "/my-shift"],
  "hr.advanced": ["/department-list", "/position-list", "/business-trip", "/my-overtime"]
};

const MODULE_BY_HREF = new Map(
  Object.entries(MODULE_MENUS).flatMap(([key, hrefs]) => hrefs.map((href) => [href, key]))
);

export const moduleOfHref = (href) => MODULE_BY_HREF.get(String(href || "").split("?")[0]) || null;

/** `modules` null = tidak dibatasi (usaha sebelum DR-34, akun platform, BE lama). */
export const isModuleOn = (modules, key) =>
  !key || !Array.isArray(modules) || modules.includes(key);

const isMenuOn = (modules, href) => isModuleOn(modules, moduleOfHref(href));

/** Menu sidebar bertingkat; grup yang jadi kosong ikut hilang. */
export const filterMenuByModules = (items, modules) => {
  if (!Array.isArray(modules)) return items;
  return items.reduce((kept, item) => {
    if (item.children?.length > 0) {
      const children = filterMenuByModules(item.children, modules);
      if (children.length > 0) kept.push({ ...item, children });
    } else if (isMenuOn(modules, item.href)) kept.push(item);
    return kept;
  }, []);
};

/** Kategori → section → item; section/kategori yang jadi kosong ikut hilang. */
export const filterCategoriesByModules = (categories, modules) => {
  if (!Array.isArray(modules)) return categories;
  return categories
    .map((cat) => ({
      ...cat,
      sections: (cat.sections || [])
        .map((s) => ({ ...s, items: (s.items || []).filter((i) => isMenuOn(modules, i.href)) }))
        .filter((s) => s.items.length > 0)
    }))
    .filter((cat) => cat.sections.length > 0);
};

/**
 * Matriks izin Role Management: baris menu modul yang mati tidak ditampilkan.
 * Hanya untuk tampilan; izin yang sudah tersimpan tidak ikut terhapus.
 */
export const filterGroupsByModules = (groups, modules) => {
  if (!Array.isArray(modules)) return groups;
  const keep = (items) => items.filter((item) => isMenuOn(modules, item.href));
  return groups
    .map((g) =>
      g.subGroups
        ? {
            ...g,
            subGroups: g.subGroups
              .map((sg) => ({ ...sg, items: keep(sg.items) }))
              .filter((sg) => sg.items.length > 0)
          }
        : { ...g, items: keep(g.items) }
    )
    .filter((g) => (g.subGroups || g.items).length > 0);
};
