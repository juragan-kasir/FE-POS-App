import React from "react";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatRupiah } from "@/lib/format";

const formatIDR = (value) => formatRupiah(value);

// E-41 (RV4): setelah tutup shift, tampilkan rekap kas (bukan cuma toast)
// supaya kasir bisa mencocokkan laci dan langsung mencetak Z-Report.
const CloseRegisterRecap = ({
  open,
  onOpenChange,
  expected = 0,
  counted = 0,
  variance = 0,
  onPrintZ,
  onDone
}) => {
  const { t } = useTranslation();
  const varianceLabel =
    variance === 0
      ? t("page.cashRegister.recap.balanced")
      : variance > 0
        ? t("page.cashRegister.recap.more", { amount: formatIDR(variance) })
        : t("page.cashRegister.recap.less", { amount: formatIDR(Math.abs(variance)) });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[420px]">
        <DialogHeader className="items-center text-center">
          <div className="mb-2 text-green-500">
            <CheckCircle2 className="h-14 w-14" strokeWidth={1.5} />
          </div>
          <DialogTitle className="text-xl font-semibold">
            {t("page.cashRegister.recap.title")}
          </DialogTitle>
          <DialogDescription>{t("page.cashRegister.recap.description")}</DialogDescription>
        </DialogHeader>

        <dl className="mt-2 space-y-2 rounded-xl border border-border bg-muted/30 p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{t("page.cashRegister.recap.expected")}</dt>
            <dd className="font-semibold tabular-nums">{formatIDR(expected)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted-foreground">{t("page.cashRegister.recap.counted")}</dt>
            <dd className="font-semibold tabular-nums">{formatIDR(counted)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-border pt-2">
            <dt className="text-muted-foreground">{t("page.cashRegister.recap.variance")}</dt>
            <dd
              className={`font-semibold tabular-nums ${
                variance === 0
                  ? "text-green-600"
                  : variance > 0
                    ? "text-amber-600"
                    : "text-destructive"
              }`}>
              {varianceLabel}
            </dd>
          </div>
        </dl>

        <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={() => onPrintZ?.()}>
            <Printer size={16} className="mr-1.5" />
            {t("page.cashRegister.recap.printZ")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              onDone?.();
              onOpenChange?.(false);
            }}>
            {t("page.cashRegister.recap.done")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CloseRegisterRecap;
