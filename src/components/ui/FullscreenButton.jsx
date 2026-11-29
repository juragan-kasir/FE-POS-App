import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Maximize2, Minimize2 } from "lucide-react";

export default function FullscreenButton() {
  const { t } = useTranslation();
  const supported = typeof document !== "undefined" && !!document.documentElement.requestFullscreen;
  const [active, setActive] = useState(
    () => typeof document !== "undefined" && !!document.fullscreenElement
  );

  useEffect(() => {
    const onChange = () => setActive(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  if (!supported) return null;

  const label = active
    ? t("header.exitFullscreen", { defaultValue: "Keluar layar penuh" })
    : t("header.enterFullscreen", { defaultValue: "Layar penuh" });

  return (
    <button
      type="button"
      data-slot="fullscreen"
      aria-label={label}
      aria-pressed={active}
      title={`${label} (F11)`}
      onClick={() =>
        document.fullscreenElement
          ? void document.exitFullscreen()
          : void document.documentElement.requestFullscreen().catch(() => undefined)
      }
      className="hidden h-9 w-9 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:inline-flex">
      {active ? (
        <Minimize2 size={16} className="sm:size-[18px]" />
      ) : (
        <Maximize2 size={16} className="sm:size-[18px]" />
      )}
    </button>
  );
}
