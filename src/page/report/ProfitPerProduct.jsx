import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { DatePicker } from "@/components/ui/date-picker";
import ExportButtons from "@/components/organism/ExportButtons";
import ReportTable from "@/components/organism/ReportTable";
import { useReportData } from "@/queries/useReportData";
import { formatCurrency } from "@/utils/reportUtils";
import { formatDateOnly, parseDateOnly, todayDateOnly } from "@/utils/dateOnly";
import PageHeader from "@/components/ui/PageHeader";

const ProfitPerProduct = () => {
  const { t } = useTranslation();
  const today = todayDateOnly();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);

  // The table and the export use the same params; the cards add up the
  // same rows (every field is there even when its column is hidden).
  const reportParams = { startDate, endDate };
  const { data: report, isLoading, isError } = useReportData("profitPerProduct", reportParams);
  const failed = isError && !report;
  const items = report?.rows || [];
  const sum = (field) => items.reduce((s, i) => s + Number(i[field] || 0), 0);
  const totalSales = sum("totalSales");
  const totalHpp = sum("totalHpp");
  const totalProfit = sum("profit");

  const cards = [
    {
      labelKey: "page.report.profitPerProduct.totalSales",
      value: totalSales,
      tone: "text-foreground"
    },
    { labelKey: "page.report.profitPerProduct.totalHpp", value: totalHpp, tone: "text-foreground" },
    {
      labelKey: "page.report.profitPerProduct.totalProfit",
      value: totalProfit,
      tone: totalProfit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"
    }
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumbs={[
          { label: t("breadcrumb.home"), href: "/dashboard-super-admin" },
          { label: t("page.report.profitPerProduct.title") }
        ]}
        title={t("page.report.profitPerProduct.title")}
        description={t("page.report.profitPerProduct.description")}>
        <ExportButtons reportKey="profitPerProduct" buildParams={() => reportParams} />
        <DatePicker
          date={parseDateOnly(startDate)}
          setDate={(d) => setStartDate(formatDateOnly(d) || today)}
        />
        <DatePicker
          date={parseDateOnly(endDate)}
          setDate={(d) => setEndDate(formatDateOnly(d) || today)}
          minDate={parseDateOnly(startDate)}
        />
      </PageHeader>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Card key={card.labelKey} className="p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              {t(card.labelKey)}
            </p>
            {isLoading ? (
              <Skeleton className="mt-2 h-7 w-32" />
            ) : (
              // A failed load is not a Rp 0 profit; the table below offers the retry.
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${failed ? "text-muted-foreground" : card.tone}`}>
                {failed ? "—" : formatCurrency(card.value)}
              </p>
            )}
          </Card>
        ))}
      </div>

      <ReportTable
        reportKey="profitPerProduct"
        params={reportParams}
        title={t("page.report.profitPerProduct.title")}
        emptyText={t("page.report.profitPerProduct.noData")}
        signedKeys={["profit", "margin"]}
      />
    </div>
  );
};

export default ProfitPerProduct;
