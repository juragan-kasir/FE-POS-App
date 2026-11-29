import { navCategories } from "@/utils/sidebar-menu";
import {
  countHiddenItems,
  filterCategoriesByProfile,
  isVisibleInProfile,
  useMenuProfileStore
} from "@/lib/menu-profile";

const hrefs = (categories) =>
  categories.flatMap((c) => (c.sections || []).flatMap((s) => (s.items || []).map((i) => i.href)));

describe("profil menu FE-POS", () => {
  const all = navCategories.super_admin;

  test("Lengkap tidak mengubah menu", () => {
    expect(filterCategoriesByProfile(all, "large")).toBe(all);
  });

  test("Ringkas: inti warung tetap ada, menu kantoran disembunyikan", () => {
    const small = hrefs(filterCategoriesByProfile(all, "small"));
    for (const keep of [
      "/product-list",
      "/category-list",
      "/stock-opname",
      "/low-stock",
      "/report/sales",
      "/report/daily",
      "/tax-list",
      "/location-list"
    ]) {
      expect(small).toContain(keep);
    }
    for (const hide of [
      "/accounting",
      "/advanced-reporting",
      "/department-list",
      "/purchase-order",
      "/bom",
      "/driver-list"
    ]) {
      expect(small).not.toContain(hide);
    }
    expect(countHiddenItems(all, "small")).toBeGreaterThan(20);
  });

  test("Standar di antara Ringkas dan Lengkap; section kosong dibuang", () => {
    const medium = filterCategoriesByProfile(all, "medium");
    expect(hrefs(medium)).toContain("/purchase-order");
    expect(hrefs(medium)).not.toContain("/accounting");
    for (const cat of medium) {
      for (const section of cat.sections) expect(section.items.length).toBeGreaterThan(0);
    }
    expect(countHiddenItems(all, "medium")).toBeLessThan(countHiddenItems(all, "small"));
  });

  test("href yang tidak dikenal selalu tampil (aman untuk menu baru)", () => {
    expect(isVisibleInProfile("/menu-baru", "small")).toBe(true);
  });

  test("pilihan disimpan per user, default Lengkap", () => {
    const { getProfile, setProfile } = useMenuProfileStore.getState();
    expect(getProfile("u1")).toBe("large");
    setProfile("u1", "small");
    expect(useMenuProfileStore.getState().getProfile("u1")).toBe("small");
    expect(useMenuProfileStore.getState().getProfile("u2")).toBe("large");
  });
});
