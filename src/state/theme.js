import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

// sumber: juragan-kasir header spec v1
// - tema: terang / gelap / ikuti sistem (`theme` = pilihan, `resolvedTheme` = yang tampil);
// - ukuran huruf: skala sama di semua app (100 / 112,5 / 125 %), disimpan per user.
export const THEME_ORDER = ["light", "dark", "system"];
export const FONT_SCALES = [
  { id: "normal", label: "Normal", short: "A", percent: 100 },
  { id: "large", label: "Besar", short: "A+", percent: 112.5 },
  { id: "xlarge", label: "Sangat Besar", short: "A++", percent: 125 }
];
// Nilai lama (sm/md/lg = 14/16/18 px) dipetakan ke skala baru.
const LEGACY_FONT = { sm: "normal", md: "normal", lg: "large" };

export const fontScaleOf = (id) =>
  FONT_SCALES.find((item) => item.id === (LEGACY_FONT[id] || id)) || FONT_SCALES[0];

const systemQuery = () => {
  try {
    return typeof window !== "undefined" && window.matchMedia
      ? window.matchMedia("(prefers-color-scheme: dark)")
      : null;
  } catch {
    return null;
  }
};

export const resolveTheme = (pref) =>
  pref === "system"
    ? systemQuery()?.matches
      ? "dark"
      : "light"
    : pref === "dark"
      ? "dark"
      : "light";

const applyFont = (scale) => {
  if (typeof document === "undefined") return;
  document.documentElement.style.fontSize = `${fontScaleOf(scale).percent}%`;
};

export const useThemeStore = create(
  persist(
    (set, get) => {
      const applyScale = (scale) => {
        const fontScale = fontScaleOf(scale).id;
        const { userKey, byUser = {} } = get();
        set({ fontScale, byUser: userKey ? { ...byUser, [userKey]: fontScale } : byUser });
        applyFont(fontScale);
      };
      return {
        theme: "light",
        resolvedTheme: "light",
        fontScale: "normal",
        byUser: {},
        userKey: null,
        setTheme: (theme) => {
          const pref = THEME_ORDER.includes(theme) ? theme : "light";
          set({ theme: pref, resolvedTheme: resolveTheme(pref) });
        },
        // Terang → gelap → ikuti sistem → terang.
        toggleTheme: () => {
          const next = THEME_ORDER[(THEME_ORDER.indexOf(get().theme) + 1) % THEME_ORDER.length];
          set({ theme: next, resolvedTheme: resolveTheme(next) });
        },
        setFontScale: applyScale,
        cycleFontScale: () => {
          const index = FONT_SCALES.findIndex(
            (item) => item.id === fontScaleOf(get().fontScale).id
          );
          applyScale(FONT_SCALES[(index + 1) % FONT_SCALES.length].id);
        },
        // Dipanggil header saat user login/berganti: muat pilihan user tersebut.
        bindUser: (userKey) => {
          if (get().userKey === userKey) return;
          const { byUser = {}, fontScale } = get();
          const saved = userKey ? byUser[userKey] : undefined;
          // User pertama di perangkat ini mewarisi pilihan lama; user lain mulai dari Normal.
          const fallback = Object.keys(byUser).length === 0 ? fontScaleOf(fontScale).id : "normal";
          const next = saved || fallback;
          set({
            userKey,
            fontScale: next,
            byUser: userKey ? { ...byUser, [userKey]: next } : byUser
          });
          applyFont(next);
        }
      };
    },
    {
      name: "app-theme",
      storage: createJSONStorage(() => localStorage),
      partialize: ({ theme, fontScale, byUser, userKey }) => ({
        theme,
        fontScale,
        byUser,
        userKey
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        applyFont(state.fontScale || "normal");
        useThemeStore.setState({
          fontScale: fontScaleOf(state.fontScale).id,
          resolvedTheme: resolveTheme(state.theme)
        });
      }
    }
  )
);

applyFont(useThemeStore.getState().fontScale || "normal");

// Ikuti perubahan tema sistem saat pilihan = "system".
systemQuery()?.addEventListener?.("change", () => {
  if (useThemeStore.getState().theme === "system") {
    useThemeStore.setState({ resolvedTheme: resolveTheme("system") });
  }
});
