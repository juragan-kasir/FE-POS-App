/* eslint-disable no-undef */
import fs from "fs";
import path from "path";

// M-3 / M-4: menu, page titles and guides use everyday words, and the menu
// has the same name as the page it opens.
const read = (file) => JSON.parse(fs.readFileSync(path.resolve(__dirname, "../..", file), "utf8"));
const locales = {
  runtime: {
    id: read("public/locales/id/translation.json"),
    en: read("public/locales/en/translation.json")
  },
  source: { id: read("src/i18n/id.json"), en: read("src/i18n/en.json") }
};

const flatten = (value, prefix = "") =>
  Object.entries(value).flatMap(([key, child]) =>
    child && typeof child === "object"
      ? flatten(child, `${prefix}${key}.`)
      : [[`${prefix}${key}`, String(child)]]
  );

const OLD_TERMS =
  /purchase order|goods receipt|bills? of materials?|\bBOM\b|\bKDS\b|super ?admin|cash register|\bregister\b|\bdashboard\b|\((AP|AR)\)/i;

describe.each(Object.keys(locales))("everyday names (%s locale)", (kind) => {
  const { id, en } = locales[kind];

  test("Indonesian text has none of the old terms", () => {
    expect(flatten(id).filter(([, text]) => OLD_TERMS.test(text))).toEqual([]);
  });

  test("the owner is never called Super Admin in English either", () => {
    expect(flatten(en).filter(([, text]) => /super ?admin/i.test(text))).toEqual([]);
  });

  test.each([
    ["sidebar.purchaseOrder", "page.purchaseOrder.list.title", "Pesanan Belanja"],
    ["sidebar.goodsReceipt", "page.goodsReceipt.list.title", "Barang Datang"],
    ["sidebar.bom", "page.bom.list.title", "Resep"],
    ["sidebar.apDashboard", "page.apDashboard.title", "Utang Supplier"],
    ["sidebar.piutang", "page.accountsReceivable.list.title", "Piutang Pelanggan"],
    ["sidebar.kitchenDisplay", "page.kitchenDisplay.title", "Layar Dapur"],
    ["sidebar.cashRegister", "page.cashRegister.current.title", "Buka & Tutup Kas"],
    ["sidebar.bundle", "page.bundle.title", "Paket"]
  ])("%s matches its page title", (menu, title, name) => {
    expect(id[menu]).toBe(name);
    expect(id[title]).toBe(name);
    expect(en[menu]).toBe(en[title]);
  });
});
