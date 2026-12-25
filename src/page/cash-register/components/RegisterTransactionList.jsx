import React, { useState } from "react";
import PropTypes from "prop-types";
import { useQuery } from "react-query";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Receipt } from "lucide-react";
import { getOrdersByStore } from "@/services/order";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRupiah, formatQty } from "@/lib/format";
import { formatStoreDate, formatStoreTime } from "@/utils/storeTimezone";
import { hasOutstanding } from "@/utils/paymentStatus";
import { CashChange, orderPaymentLabel } from "./CashTender";

const PAGE_SIZE = 50;
const COLUMNS =
  "xl:grid-cols-[minmax(0,1.8fr)_minmax(0,0.9fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]";

const isCancelled = (order) => ["cancelled", "void"].includes(order.status);

const itemsText = (order) =>
  (order.items || []).map((item) => `${formatQty(item.quantity)}× ${item.productName}`).join(", ");

const Cell = ({ label, children, className = "" }) => (
  <div className={`min-w-0 text-sm xl:text-right ${className}`}>
    <span className="block text-xs text-muted-foreground xl:hidden">{label}</span>
    {children}
  </div>
);

Cell.propTypes = {
  label: PropTypes.string.isRequired,
  children: PropTypes.node,
  className: PropTypes.string
};

// Every sale since the register was opened: one row per sale on a wide
// screen, a labelled card below that, so nothing scrolls sideways.
const RegisterTransactionList = ({ storeId, register }) => {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const timezone = register.storeData?.timezone;
  const { data, isLoading, isError, refetch } = useQuery(
    ["register-orders", storeId, register.id, page],
    () =>
      getOrdersByStore({
        location: storeId,
        cashRegisterId: register.id,
        page,
        limit: PAGE_SIZE
      }),
    { keepPreviousData: true, refetchOnMount: "always" }
  );
  const orders = data?.data || [];
  const total = data?.pagination?.total ?? orders.length;
  const totalPages = data?.pagination?.totalPages || 1;
  const labels = {
    invoice: t("page.cashRegister.detail.tableInvoice"),
    payment: t("page.cashRegister.detail.tablePayment"),
    time: t("page.cashRegister.detail.tableTime"),
    total: t("page.cashRegister.detail.tableTotal"),
    received: t("page.cashRegister.detail.tableReceived"),
    change: t("page.cashRegister.detail.tableChange")
  };

  const paymentCell = (order) => {
    if (isCancelled(order)) {
      return (
        <span className="font-medium text-destructive">
          {t("page.cashRegister.detail.reason.CANCELLED_VOID")}
        </span>
      );
    }
    if (hasOutstanding(order.paymentStatus)) {
      return (
        <span className="font-medium text-amber-700 dark:text-amber-400">
          {t("page.cashRegister.detail.reason.UNPAID")}
        </span>
      );
    }
    return orderPaymentLabel(order);
  };

  let content;
  if (isLoading) {
    content = (
      <div className="space-y-3 p-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  } else if (isError) {
    content = (
      <div className="p-8 text-center text-sm text-muted-foreground">
        <p>{t("page.cashRegister.close.loadFailed")}</p>
        <Button variant="outline" size="sm" className="mt-3" onClick={() => refetch()}>
          {t("common.retry")}
        </Button>
      </div>
    );
  } else if (orders.length === 0) {
    content = (
      <div className="p-8 text-center text-sm text-muted-foreground">
        <Receipt size={32} className="mx-auto mb-2 text-muted-foreground/40" aria-hidden="true" />
        {t("page.cashRegister.detail.noTransactions")}
      </div>
    );
  } else {
    content = (
      <>
        <div
          aria-hidden="true"
          className={`hidden gap-3 border-b border-border bg-muted/50 px-4 py-2 text-xs font-semibold text-muted-foreground xl:grid ${COLUMNS}`}>
          <span>{labels.invoice}</span>
          <span className="text-right">{labels.time}</span>
          <span className="text-right">{labels.payment}</span>
          <span className="text-right">{labels.total}</span>
          <span className="text-right">{labels.received}</span>
          <span className="text-right">{labels.change}</span>
        </div>
        <ul className="divide-y divide-border">
          {orders.map((order) => (
            <li
              key={order.id}
              className={`grid grid-cols-2 gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-3 xl:items-center ${COLUMNS}`}>
              <div className="col-span-full min-w-0 xl:col-span-1">
                <p className="truncate text-sm font-semibold">{order.orderNumber || "-"}</p>
                <p className="truncate text-xs text-muted-foreground" title={itemsText(order)}>
                  {itemsText(order) || order.cashierName}
                </p>
              </div>
              <Cell label={labels.time} className="tabular-nums">
                {formatStoreTime(order.createdAt, timezone).slice(0, 5)}
                <span className="ml-1 text-xs text-muted-foreground xl:ml-0 xl:block">
                  {formatStoreDate(order.createdAt, timezone)}
                </span>
              </Cell>
              <Cell label={labels.payment}>{paymentCell(order)}</Cell>
              <Cell label={labels.total} className="font-semibold tabular-nums">
                {formatRupiah(order.totalPrice)}
              </Cell>
              <Cell label={labels.received} className="tabular-nums">
                {order.cashTender ? formatRupiah(order.cashTender.received) : "-"}
              </Cell>
              <Cell label={labels.change}>
                <CashChange tender={order.cashTender} />
              </Cell>
            </li>
          ))}
        </ul>
      </>
    );
  }

  return (
    <section
      aria-labelledby="register-transactions-title"
      className="flex flex-col rounded-xl border border-border bg-card lg:min-h-0 lg:overflow-hidden">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
        <h3 id="register-transactions-title" className="text-sm font-semibold">
          {t("page.cashRegister.detail.transactionHistory")}
        </h3>
        <span className="text-xs text-muted-foreground">
          {t("page.cashRegister.detail.transactionCount", { count: total })}
        </span>
      </div>
      <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">{content}</div>
      {totalPages > 1 && (
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-4 py-2">
          <span className="text-xs tabular-nums text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            aria-label={t("common.previousPage")}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}>
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label={t("common.nextPage")}
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}>
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
      )}
    </section>
  );
};

RegisterTransactionList.propTypes = {
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  register: PropTypes.object.isRequired
};

export default RegisterTransactionList;
