import React from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, CircleDot, FlaskConical, Loader2 } from "lucide-react";

const VARIANTS = {
  demo: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  live: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  loading: "border-border bg-muted/60 text-muted-foreground",
  error: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300"
};

const ICONS = { demo: FlaskConical, live: CircleDot, loading: Loader2, error: AlertTriangle };

export default function ModeBadge({ mode = "live", compact = false, className = "", ...rest }) {
  const { t } = useTranslation();
  const variant = VARIANTS[mode] ? mode : "live";
  const Icon = ICONS[variant];
  const label = t(`mode.${variant}`, {
    defaultValue:
      variant === "demo"
        ? "Demo"
        : variant === "live"
          ? "Live"
          : variant === "loading"
            ? "Memuat…"
            : "Galat"
  });

  return (
    <span
      data-variant={variant}
      {...rest}
      title={t(`mode.hint.${variant}`, { defaultValue: label })}
      className={`inline-flex max-w-[12rem] items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${VARIANTS[variant]} ${className}`}>
      <Icon size={12} className={variant === "loading" ? "shrink-0 animate-spin" : "shrink-0"} />
      <span className={compact ? "max-w-[7rem] truncate" : "truncate"}>{label}</span>
    </span>
  );
}
