import React, { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { fontScaleOf, useThemeStore } from "@/state/theme";

// sumber: juragan-kasir header spec v1 — A / A+ / A++ (100 / 112,5 / 125 %), disimpan per user.
export default function FontSizeButton({ className = "" }) {
  const { t } = useTranslation();
  const fontScale = useThemeStore((s) => s.fontScale);
  const cycleFontScale = useThemeStore((s) => s.cycleFontScale);
  const setFontScale = useThemeStore((s) => s.setFontScale);
  const current = fontScaleOf(fontScale);
  const label = `${t("header.fontSize", { defaultValue: "Ukuran huruf" })}: ${current.label}`;

  useEffect(() => {
    // Nilai lama (sm/md/lg) dinormalisasi sekali.
    if (fontScale && fontScale !== current.id && setFontScale) setFontScale(current.id);
  }, [fontScale, current.id, setFontScale]);

  return (
    <button
      type="button"
      data-slot="fontsize"
      onClick={() => (cycleFontScale ? cycleFontScale() : setFontScale?.(current.id))}
      aria-label={label}
      title={label}
      className={`inline-flex h-9 min-w-9 items-center justify-center rounded-xl border border-border/60 bg-card/60 px-2 text-sm font-bold text-muted-foreground transition-all hover:bg-accent hover:text-foreground ${className}`}>
      {current.short}
    </button>
  );
}
