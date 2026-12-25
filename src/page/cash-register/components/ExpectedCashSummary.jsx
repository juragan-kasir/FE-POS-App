import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { cashTenderRows } from "./CashTender";

const varianceTone = (variance) => {
  if (variance > 0) return "text-green-600";
  if (variance < 0) return "text-destructive";
  return "text-muted-foreground";
};

const signedAmount = (variance, formatAmount) => {
  if (variance === 0) return formatAmount(0);
  return `${variance > 0 ? "+" : ""}${formatAmount(variance)}`;
};

// Only cash rows, so they add up to the expected cash. Total sales used to
// stand here with e-wallet and QRIS included, next to a cash-only result.
const ExpectedCashSummary = ({
  openingBalance,
  cashSales,
  cashTender = null,
  cashIn = 0,
  cashOut = 0,
  totalExpenses,
  expectedCash,
  variance = null,
  formatAmount
}) => {
  const { t } = useTranslation();
  const rows = [
    {
      label: t("page.cashRegister.current.openingBalance"),
      value: formatAmount(openingBalance || 0)
    },
    ...(cashTender
      ? cashTenderRows(cashTender, t)
      : [
          {
            label: t("page.cashRegister.detail.cashSalesReceived"),
            value: formatAmount(cashSales || 0)
          }
        ]),
    ...(cashIn > 0
      ? [{ label: t("page.cashRegister.detail.activeCashIn"), value: formatAmount(cashIn) }]
      : []),
    ...(cashOut > 0
      ? [{ label: t("page.cashRegister.detail.activeCashOut"), value: formatAmount(-cashOut) }]
      : []),
    {
      label: t("page.cashRegister.current.totalExpenses"),
      value: formatAmount(totalExpenses > 0 ? -totalExpenses : 0)
    }
  ];
  return (
    <div className="rounded-lg bg-muted/30 p-4 space-y-2 text-sm">
      {rows.map((row) => (
        <div key={row.label} className="flex justify-between gap-3">
          <span className="text-muted-foreground">{row.label}</span>
          <span className="shrink-0 font-medium tabular-nums">{row.value}</span>
        </div>
      ))}
      <div className="border-t pt-2 flex justify-between gap-3 font-semibold">
        <span>{t("page.cashRegister.current.expectedCash")}</span>
        <span className="tabular-nums">{formatAmount(expectedCash)}</span>
      </div>
      {variance != null && (
        <div className="flex justify-between text-xs pt-1">
          <span className="text-muted-foreground">{t("page.cashRegister.current.variance")}</span>
          <span className={varianceTone(variance)}>{signedAmount(variance, formatAmount)}</span>
        </div>
      )}
    </div>
  );
};

ExpectedCashSummary.propTypes = {
  openingBalance: PropTypes.oneOfType([PropTypes.number, PropTypes.string]),
  cashSales: PropTypes.number,
  cashTender: PropTypes.object,
  cashIn: PropTypes.number,
  cashOut: PropTypes.number,
  totalExpenses: PropTypes.number,
  expectedCash: PropTypes.number,
  variance: PropTypes.number,
  formatAmount: PropTypes.func.isRequired
};

export default ExpectedCashSummary;
