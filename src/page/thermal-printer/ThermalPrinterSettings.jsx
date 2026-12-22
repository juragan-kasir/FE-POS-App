import React from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import PageHeader from "@/components/ui/PageHeader";
import { PrinterSettings } from "@/components/ui/kit/printer-settings";

// The printer belongs to the device at the counter, so every role that can
// print may connect one. (Printing from the server never reaches it.)
const ThermalPrinterSettings = () => {
  const { t } = useTranslation();
  return (
    <div className="space-y-6">
      <PageHeader title={t("printer.title")} description={t("printer.desc")} />
      <Card className="p-4 sm:p-6">
        <PrinterSettings />
      </Card>
    </div>
  );
};

export default ThermalPrinterSettings;
