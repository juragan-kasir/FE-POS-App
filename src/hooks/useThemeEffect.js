import { useEffect } from "react";
import { useThemeStore } from "@/state/theme";

export function useThemeEffect() {
  // resolvedTheme = tema yang tampil (pilihan "system" sudah diterjemahkan).
  const theme = useThemeStore((s) => s.resolvedTheme || s.theme);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
}
