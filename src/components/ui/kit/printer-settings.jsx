// GENERATED from POS-APP design/ui-kit — edit there, run sync.mjs
import * as React from "react";
import { Bluetooth, Cable, Printer, Usb } from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  connectPrinter,
  detectDevice,
  disconnectPrinter,
  isPrinterConnected,
  loadPrinter,
  printDocument,
  printerSupport,
  printTest,
  savePrinter
} from "@/lib/printer";
const MODES = [
  { id: "browser", icon: Printer },
  { id: "bluetooth", icon: Bluetooth },
  { id: "usb", icon: Usb },
  { id: "serial", icon: Cable }
];
const PAPERS = ["58mm", "80mm"];
const errorKey = (error) => `printer.error.${error?.code || "SEND_FAILED"}`;
/** Cetak ke printer perangkat ini, dengan pesan yang sama di semua app. */
export const usePrint = () => {
  const { t } = useTranslation();
  return async (source, browserPrint) => {
    try {
      const result = await printDocument(source, browserPrint);
      if (result === "direct") toast.success(t("printer.sent"));
      if (result === "fallback") toast.warning(t("printer.fallback"));
    } catch (error) {
      toast.error(t(errorKey(error)));
    }
  };
};
const optionClass = (active) =>
  `flex items-center gap-3 rounded-xl border p-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${active ? "border-primary bg-primary/5 ring-2 ring-primary/20" : "hover:bg-muted/40"}`;
/** Isi pengaturan printer. Disimpan per perangkat, bukan per outlet. */
export function PrinterSettings() {
  const { t } = useTranslation();
  const [settings, setSettings] = React.useState(
    () => loadPrinter() ?? { mode: "browser", paper: "58mm", name: "" }
  );
  const [busy, setBusy] = React.useState(false);
  const support = printerSupport();
  const supported = (id) => id === "browser" || support[id];
  // Hanya cara yang bisa dipakai di perangkat dan browser ini yang ditawarkan.
  const modes = MODES.filter(({ id }) => supported(id));
  const deviceId = detectDevice();
  const device = t(`printer.device.${deviceId}`);
  const isApple = deviceId === "iphone" || deviceId === "ipad";
  const [mode, setMode] = React.useState(supported(settings.mode) ? settings.mode : "browser");
  const saved = settings.mode === mode && mode !== "browser";
  const update = (next) => {
    savePrinter(next);
    setSettings(next);
  };
  const chooseMode = (next) => {
    setMode(next);
    if (next !== "browser") return;
    void disconnectPrinter();
    update({ ...settings, mode: "browser", name: "" });
  };
  const run = async (action, success) => {
    setBusy(true);
    try {
      const name = await action();
      toast.success(t(success, { name: name || settings.name }));
    } catch (error) {
      if (error?.code !== "CANCELLED") toast.error(t(errorKey(error)));
    } finally {
      setBusy(false);
    }
  };
  const connect = () => {
    if (mode === "browser") return;
    void run(async () => {
      const name = await connectPrinter(mode, settings.paper);
      setSettings({ mode, paper: settings.paper, name });
      return name;
    }, "printer.connected");
  };
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{t("printer.thisDevice", { device })}</p>
      <div
        role="radiogroup"
        aria-label={t("printer.modeLabel")}
        className="grid gap-2 sm:grid-cols-2">
        {modes.map(({ id, icon: Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            disabled={busy}
            onClick={() => chooseMode(id)}
            className={optionClass(mode === id)}>
            <Icon size={18} className="shrink-0" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block font-semibold">{t(`printer.mode.${id}`)}</span>
              <span className="block text-xs text-muted-foreground">
                {t(`printer.modeDesc.${id}`)}
              </span>
            </span>
          </button>
        ))}
      </div>

      {modes.length === 1 && (
        <p role="note" className="rounded-xl border bg-muted/40 p-3 text-sm">
          {t(isApple ? "printer.hintApple" : "printer.hintBrowser", { device })}
        </p>
      )}

      {mode !== "browser" && (
        <>
          <div
            role="radiogroup"
            aria-label={t("printer.paperLabel")}
            className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium" aria-hidden="true">
              {t("printer.paperLabel")}
            </span>
            {PAPERS.map((paper) => (
              <button
                key={paper}
                type="button"
                role="radio"
                aria-checked={settings.paper === paper}
                disabled={busy}
                onClick={() =>
                  saved ? update({ ...settings, paper }) : setSettings({ ...settings, paper })
                }
                className={optionClass(settings.paper === paper)}>
                {paper.replace("mm", " mm")}
              </button>
            ))}
          </div>

          <p role="status" className="text-sm text-muted-foreground">
            {!saved
              ? t("printer.statusNone")
              : t(isPrinterConnected() ? "printer.statusConnected" : "printer.statusSaved", {
                  name: settings.name
                })}
          </p>

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={connect} disabled={busy}>
              {t(saved ? "printer.change" : "printer.connect")}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || !saved}
              onClick={() => void run(() => printTest(settings), "printer.testSent")}>
              {t("printer.test")}
            </Button>
          </div>

          <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>{t("printer.tipBlank")}</li>
            {mode === "bluetooth" && (
              <li>
                {t(support.serial ? "printer.tipBluetooth" : "printer.tipBluetoothMobile", {
                  device
                })}
              </li>
            )}
          </ul>
        </>
      )}
      <p className="text-xs text-muted-foreground">{t("printer.deviceNote")}</p>
    </div>
  );
}
