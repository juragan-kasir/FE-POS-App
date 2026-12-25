import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { formatRupiah } from "@/lib/format";
import { paymentMethodLabel } from "@/utils/payment";

// The change of one cash sale. "Uang pas" and "no cash involved" are
// different answers, so neither is shown as Rp 0.
export const CashChange = ({ tender }) => {
  const { t } = useTranslation();
  if (!tender) return <span className="text-muted-foreground">-</span>;
  if (!(Number(tender.change) > 0)) {
    return (
      <span className="inline-flex rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
        {t("page.cashier.exactCash")}
      </span>
    );
  }
  return <span className="tabular-nums">{formatRupiah(tender.change)}</span>;
};

CashChange.propTypes = {
  tender: PropTypes.shape({ received: PropTypes.number, change: PropTypes.number })
};

// From the payments: a split bill has no method on the order itself.
export const orderPaymentLabel = (order) =>
  (order.paymentMethods?.length ? order.paymentMethods : [order.paymentMethod])
    .map(paymentMethodLabel)
    .filter(Boolean)
    .join(" + ") || "-";

// Tendered − change − refunds = the cash that stayed in the drawer.
export const cashTenderRows = (tender, t) => {
  if (!tender) return [];
  return [
    { label: t("page.cashRegister.tender.received"), value: formatRupiah(tender.received) },
    {
      label: t("page.cashRegister.tender.change", {
        changed: tender.changeCount,
        exact: tender.exactCount
      }),
      value: formatRupiah(0 - tender.change)
    },
    ...(tender.refunds > 0
      ? [{ label: t("page.cashRegister.tender.refunds"), value: formatRupiah(-tender.refunds) }]
      : [])
  ];
};
