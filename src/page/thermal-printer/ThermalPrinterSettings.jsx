import React from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import PageHeader from "@/components/ui/PageHeader";
import { PrinterSettings } from "@/components/ui/kit/printer-settings";
import { useUserSession } from "@/hooks/useUserSession";
import { canOpenPage } from "@/utils/pageAccess";

const INVOICE_PAGE = "/invoice-page";

// The printer belongs to the device at the counter, so every role that can
// print may connect one. (Printing from the server never reaches it.)
const ThermalPrinterSettings = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useUserSession();
  // Someone without access to the invoice page goes back to their dashboard.
  const canInvoice = canOpenPage(user, INVOICE_PAGE);
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("printer.title")}
        description={t("printer.desc")}
        breadcrumbs={[
          { label: t("breadcrumb.home"), href: "/dashboard-super-admin" },
          ...(canInvoice ? [{ label: t("page.invoice.title"), href: INVOICE_PAGE }] : []),
          { label: t("printer.title") }
        ]}
        backLink="/dashboard-super-admin"
        onBack={canInvoice ? () => navigate(INVOICE_PAGE) : undefined}
      />
      <Card className="p-4 sm:p-6">
        <PrinterSettings />
      </Card>
    </div>
  );
};

export default ThermalPrinterSettings;
