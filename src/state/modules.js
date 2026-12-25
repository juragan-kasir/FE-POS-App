import { create } from "zustand";
import { MODULE_MENUS, isModuleOn } from "@/lib/modules";
import { readRememberedUser } from "@/lib/remembered-session";
import { restoreTabSession } from "@/lib/tab-session";

// Modul usaha yang menyala (DR-34). Awalnya dari jawaban login supaya layar
// pertama langsung benar, lalu disegarkan dari /auth/context (useModules).
const fromLogin = () => {
  try {
    restoreTabSession();
    const user = JSON.parse(sessionStorage.getItem("user")) || readRememberedUser();
    return Array.isArray(user?.modules) ? user.modules : null;
  } catch {
    return null;
  }
};

export const useModulesStore = create((set) => ({
  modules: fromLogin(),
  setModules: (modules) => set({ modules: Array.isArray(modules) ? modules : null }),
  // BE menolak modul ini (403 MODULE_DISABLED): baru dimatikan di Console.
  disable: (key) =>
    set((state) => ({
      modules: (state.modules || Object.keys(MODULE_MENUS)).filter((m) => m !== key)
    }))
}));

export const useModuleOn = (key) => useModulesStore((s) => isModuleOn(s.modules, key));

export const disabledModuleFromError = (error) => {
  const res = error?.response;
  return res?.status === 403 && res.data?.code === "MODULE_DISABLED" ? res.data.module : null;
};
