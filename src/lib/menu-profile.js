import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// Profil menu (audit fitur 11-29, FE-POS "Menu & navigasi"): warung kecil cukup
// melihat Kasir, Menu, Stok, Laporan; restoran besar tetap dapat menu lengkap.
// Ini hanya merapikan tampilan sidebar, BUKAN hak akses: halaman tetap bisa
// dibuka lewat cari ⌘K atau URL, dan izin tetap diatur Role Management.
export const MENU_PROFILES = ["small", "medium", "large"];

// href → profil minimum yang menampilkannya. href yang tidak terdaftar selalu tampil.
const MIN_PROFILE = {
  // Standar (menengah)
  "/price-list-template": "medium",
  "/reservation": "medium",
  "/member-tier": "medium",
  "/employee-list": "medium",
  "/shift-template-list": "medium",
  "/shift-list": "medium",
  "/my-shift": "medium",
  "/bundle": "medium",
  "/promo-list": "medium",
  "/supplier-category": "medium",
  "/ingredient-category": "medium",
  "/ingredient": "medium",
  "/bom": "medium",
  "/purchase-order": "medium",
  "/purchase-payment": "medium",
  "/purchase-return": "medium",
  "/stock-transfer": "medium",
  "/production-order": "medium",
  "/expense-category": "medium",
  "/report/cash-flow": "medium",
  "/role-management": "medium",
  "/report/settings": "medium",
  "/backup": "medium",
  // Lengkap (besar)
  "/department-list": "large",
  "/position-list": "large",
  "/business-trip": "large",
  "/my-overtime": "large",
  "/supplier-score-list": "large",
  "/goods-request": "large",
  "/ap-dashboard": "large",
  "/delivery-orders": "large",
  "/driver-list": "large",
  "/accounting": "large",
  "/advanced-reporting": "large"
};

const rank = (profile) => Math.max(0, MENU_PROFILES.indexOf(profile));

export const isVisibleInProfile = (href, profile) => {
  const min = MIN_PROFILE[href];
  return !min || rank(profile) >= rank(min);
};

/** Saring kategori → section → item; section/kategori yang jadi kosong dibuang. */
export const filterCategoriesByProfile = (categories, profile) => {
  if (!Array.isArray(categories) || profile === "large") return categories;
  return categories
    .map((cat) => ({
      ...cat,
      sections: (cat.sections || [])
        .map((section) => ({
          ...section,
          items: (section.items || []).filter((item) => isVisibleInProfile(item.href, profile))
        }))
        .filter((section) => section.items.length > 0)
    }))
    .filter((cat) => cat.sections.length > 0);
};

export const countHiddenItems = (categories, profile) => {
  const all = (categories || []).flatMap((c) => (c.sections || []).flatMap((s) => s.items || []));
  return all.filter((item) => !isVisibleInProfile(item.href, profile)).length;
};

// Disimpan per user di perangkat ini (tablet bersama kasir + owner).
export const useMenuProfileStore = create(
  persist(
    (set, get) => ({
      byUser: {},
      getProfile: (userKey) => get().byUser[userKey || "anon"] || "large",
      setProfile: (userKey, profile) =>
        set((state) => ({
          byUser: {
            ...state.byUser,
            [userKey || "anon"]: MENU_PROFILES.includes(profile) ? profile : "large"
          }
        }))
    }),
    { name: "pos-menu-profile", storage: createJSONStorage(() => localStorage) }
  )
);

export const useMenuProfile = (userKey) => {
  const profile = useMenuProfileStore((s) => s.byUser[userKey || "anon"] || "large");
  const setProfile = useMenuProfileStore((s) => s.setProfile);
  return [profile, (next) => setProfile(userKey, next)];
};
