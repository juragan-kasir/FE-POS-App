import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { PrinterSettings } from "@/components/ui/kit/printer-settings";
import { loadPrinter } from "@/lib/printer";

const savedPrinter = () => {
  const saved = loadPrinter();
  return saved && saved.mode !== "browser" ? saved.name : "";
};

// Dashboard shortcut to the same settings as /thermal-printer. Shows the name
// of the printer once one is paired with this device.
const PrinterDialogButton = () => {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [printer, setPrinter] = useState(savedPrinter);

  const handleOpenChange = (next) => {
    setOpen(next);
    if (!next) setPrinter(savedPrinter());
  };

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-10 shrink-0 gap-2"
        title={t("printer.title")}
        onClick={() => setOpen(true)}>
        <Printer size={16} aria-hidden="true" />
        <span className="max-w-[10rem] truncate">{printer || t("printer.connect")}</span>
        {printer && <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />}
      </Button>
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{t("printer.title")}</DialogTitle>
            <DialogDescription>{t("printer.desc")}</DialogDescription>
          </DialogHeader>
          <PrinterSettings />
        </DialogContent>
      </Dialog>
    </>
  );
};

export default PrinterDialogButton;
