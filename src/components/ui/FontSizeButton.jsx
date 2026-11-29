import React from "react";
import { useTranslation } from "react-i18next";
import { useThemeStore } from "@/state/theme";

const ORDER = ["sm", "md", "lg"];
const SHORT = { sm: "A", md: "A+", lg: "A++" };

export default function FontSizeButton({ className = "" }) {
  const { t } = useTranslation();
  const fontScale = useThemeStore((s) => s.fontScale);
  const setFontScale = useThemeStore((s) => s.setFontScale);
  const current = ORDER.includes(fontScale) ? fontScale : "md";
  const next = ORDER[(ORDER.indexOf(current) + 1) % ORDER.length];
  const label = t("header.fontSize", { defaultValue: "Ukuran huruf" });

  return (
    <button
      type="button"
      data-slot="fontsize"
      onClick={() => setFontScale(next)}
      aria-label={label}
      title={label}
      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border border-border bg-card px-2 text-sm font-bold text-muted-foreground hover:bg-accent hover:text-foreground transition-colors ${className}`}>
      {SHORT[current]}
    </button>
  );
}
