import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

const FONT_SIZE = { sm: "14px", md: "16px", lg: "18px" };

const applyFont = (scale) => {
  if (typeof document === "undefined") return;
  document.documentElement.style.fontSize = FONT_SIZE[scale] || FONT_SIZE.md;
};

export const useThemeStore = create(
  persist(
    (set) => ({
      theme: "light",
      fontScale: "md",
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((state) => {
          const next = state.theme === "dark" ? "light" : "dark";
          return { theme: next };
        }),
      setFontScale: (fontScale) => {
        set({ fontScale });
        applyFont(fontScale);
      }
    }),
    {
      name: "app-theme",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (state) applyFont(state.fontScale || "md");
      }
    }
  )
);

applyFont(useThemeStore.getState().fontScale || "md");
