import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { AlertCircle, Check, Loader2, RotateCcw, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ATTEMPT_STATUS } from "@/state/checkout-attempt";
import OpenBillButton from "./OpenBillButton";

const CheckoutFooter = ({
  total,
  quote,
  formatPrice,
  priceChange,
  onApplyServerPrices,
  attemptBlocking,
  attemptStatus,
  attempt,
  recordedOrder,
  mutationLoading,
  onRetryAttempt,
  onOpenRecordedOrder,
  recovering,
  onDiscardAttempt,
  confirmDiscard,
  qrisInvalidated,
  qrisPending,
  isQrisPayment,
  renderReferenceField,
  onClearPendingQris,
  onQrisConfirm,
  referenceTrimmed,
  canSubmit,
  submitBlockedReason,
  onSubmit,
  canSaveOpenBill,
  store,
  items,
  selectedTable,
  cashierId,
  cashierName,
  hasOrderDiscount,
  onBillSaved
}) => {
  const { t } = useTranslation();

  return (
    <div className="border-t border-border/50 p-4 shrink-0 space-y-2">
      <div
        className="flex items-baseline justify-between gap-3"
        data-testid="checkout-footer-total">
        <span className="text-sm font-medium text-muted-foreground">{t("page.cashier.total")}</span>
        <span className="text-xl font-bold text-primary tabular-nums">
          {quote ? `Rp ${formatPrice(total)}` : "…"}
        </span>
      </div>
      {priceChange && (
        <div
          data-testid="price-change-panel"
          role={priceChange.applied ? "status" : "alert"}
          aria-live={priceChange.applied ? "polite" : "assertive"}
          className={`rounded-xl border p-3 space-y-2 ${
            priceChange.applied
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-amber-500/40 bg-amber-500/10"
          }`}>
          <div className="flex items-start gap-2">
            {priceChange.applied ? (
              <Check size={16} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : (
              <AlertCircle
                size={16}
                className="mt-0.5 shrink-0 text-amber-600"
                aria-hidden="true"
              />
            )}
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                {priceChange.applied
                  ? t("page.cashier.priceChanged.appliedTitle", "Prices updated")
                  : t("page.cashier.priceChanged.title", "Prices changed")}
              </p>
              <p className="text-xs text-muted-foreground">
                {priceChange.applied
                  ? t(
                      "page.cashier.priceChanged.appliedDesc",
                      "Review the new total, then confirm payment again."
                    )
                  : t(
                      "page.cashier.priceChanged.desc",
                      "This order was not created. The prices below changed at this outlet. Apply the updated prices and review the total before confirming payment again."
                    )}
              </p>
            </div>
          </div>
          <ul className="space-y-1">
            {priceChange.items.map((entry) => (
              <li key={entry.index} className="flex items-start justify-between gap-2 text-xs">
                <span className="min-w-0 break-words text-foreground">
                  {entry.name || t("page.cashier.priceChanged.unmatched", "Item no longer in cart")}
                  {entry.variantName ? ` (${entry.variantName})` : ""}
                </span>
                <span className="shrink-0 tabular-nums">
                  <span className="text-muted-foreground line-through">
                    Rp {formatPrice(entry.expectedPrice)}
                  </span>
                  <span className="mx-1 text-muted-foreground" aria-hidden="true">
                    →
                  </span>
                  <span className="sr-only">{t("page.cashier.priceChanged.now", "now")} </span>
                  <span className="font-semibold text-foreground">
                    Rp {formatPrice(entry.currentPrice)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {!priceChange.applied && (
            <Button
              type="button"
              variant="draft"
              onClick={onApplyServerPrices}
              className="w-full h-11 rounded-xl font-semibold text-sm">
              <RotateCcw size={16} aria-hidden="true" />
              {t("page.cashier.priceChanged.apply", "Apply updated prices")}
            </Button>
          )}
        </div>
      )}
      {attemptBlocking && (
        <div
          role="alert"
          data-testid="checkout-attempt-panel"
          data-attempt-status={attemptStatus}
          className="flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <div className="flex items-start gap-2">
            <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
            <div className="flex-1 space-y-1">
              {attemptStatus === ATTEMPT_STATUS.UNKNOWN && (
                <>
                  {attempt?.reason === "unconfirmed" ? (
                    <>
                      <p className="font-semibold">{t("page.cashier.attempt.unconfirmedTitle")}</p>
                      <p>{t("page.cashier.attempt.unconfirmedBody")}</p>
                      {attempt?.serverMessage && (
                        <p data-testid="checkout-attempt-server-message">
                          {t("page.cashier.attempt.serverMessage")}: {attempt.serverMessage}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="font-semibold">{t("page.cashier.attempt.unknownTitle")}</p>
                      <p>{t("page.cashier.attempt.unknownBody")}</p>
                    </>
                  )}
                  {Number.isInteger(attempt?.payload?.expectedTotal) && (
                    <p data-testid="checkout-attempt-total">
                      {t("page.cashier.attempt.originalTotal")}: Rp{" "}
                      {formatPrice(attempt.payload.expectedTotal)}
                    </p>
                  )}
                </>
              )}
              {attemptStatus === ATTEMPT_STATUS.IN_FLIGHT && (
                <p className="font-semibold">{t("page.cashier.attempt.inFlight")}</p>
              )}
              {(attemptStatus === ATTEMPT_STATUS.CONFLICT ||
                attemptStatus === ATTEMPT_STATUS.RECORDED) &&
                (recordedOrder?.id ? (
                  <>
                    <p className="font-semibold">{t("page.cashier.attempt.recordedTitle")}</p>
                    <p data-testid="checkout-attempt-order">
                      {recordedOrder.orderNumber || `#${recordedOrder.id}`}
                      {Number.isFinite(recordedOrder.totalPrice)
                        ? ` · Rp ${formatPrice(recordedOrder.totalPrice)}`
                        : ""}
                    </p>
                    <p>{t("page.cashier.attempt.recordedBody")}</p>
                  </>
                ) : (
                  <>
                    <p className="font-semibold">{t("page.cashier.attempt.conflictTitle")}</p>
                    <p>{t("page.cashier.attempt.conflictBody")}</p>
                  </>
                ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {attemptStatus === ATTEMPT_STATUS.UNKNOWN && attempt?.payload && (
              <Button
                size="sm"
                variant="success"
                onClick={onRetryAttempt}
                disabled={mutationLoading}>
                {t("page.cashier.attempt.retrySame")}
              </Button>
            )}
            {recordedOrder?.id &&
              (attemptStatus === ATTEMPT_STATUS.CONFLICT ||
                attemptStatus === ATTEMPT_STATUS.RECORDED) && (
                <Button
                  size="sm"
                  variant="success"
                  onClick={onOpenRecordedOrder}
                  loading={recovering}>
                  {t("page.cashier.attempt.openRecorded")}
                </Button>
              )}
            {(attemptStatus === ATTEMPT_STATUS.UNKNOWN ||
              (attemptStatus === ATTEMPT_STATUS.CONFLICT && !recordedOrder?.id)) && (
              <Button
                size="sm"
                variant="danger"
                onClick={onDiscardAttempt}
                disabled={mutationLoading}>
                {confirmDiscard
                  ? t("page.cashier.attempt.discardConfirm")
                  : t("page.cashier.attempt.discard")}
              </Button>
            )}
          </div>
        </div>
      )}
      {qrisInvalidated && !qrisPending && (
        <div
          role="alert"
          data-testid="qris-invalidated"
          className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            {t(
              "page.cashier.qris.invalidated",
              "QRIS dibatalkan karena checkout berubah. QR di layar pelanggan tidak berlaku — mulai QRIS lagi."
            )}
          </span>
        </div>
      )}
      {qrisPending && isQrisPayment ? (
        <>
          <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-sm dark:bg-amber-900/20 dark:border-amber-800/50">
            <Wallet
              size={16}
              className="text-amber-600 dark:text-amber-400 mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold text-amber-800 dark:text-amber-300">
                {t("page.cashier.qris.manualTitle", "Pembayaran manual")}
              </p>
              <p className="text-xs text-muted-foreground">
                {t(
                  "page.cashier.qris.manualDesc",
                  "Minta pelanggan membayar, lalu masukkan nomor referensi setelah dana diterima."
                )}
              </p>
              <p className="mt-1.5 flex items-start gap-1 text-xs font-medium text-amber-700 dark:text-amber-400">
                <AlertCircle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                {t(
                  "page.cashier.qris.confirmWarning",
                  "Jangan konfirmasi sebelum dana benar-benar diterima."
                )}
              </p>
            </div>
          </div>
          {renderReferenceField()}
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={onClearPendingQris}
              className="flex-1 h-12 rounded-xl">
              {t("page.cashier.cancel", "Batal")}
            </Button>
            <Button
              variant="success"
              onClick={onQrisConfirm}
              disabled={mutationLoading || referenceTrimmed === ""}
              disabledReason={
                mutationLoading ? undefined : t("page.cashier.collectPayment.reference.required")
              }
              className="flex-[2] h-12 rounded-xl font-semibold text-sm">
              {mutationLoading ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Check size={16} />
              )}
              {mutationLoading
                ? t("page.cashier.processing")
                : t("page.cashier.qris.confirmReceived", "Konfirmasi Pembayaran Diterima")}
            </Button>
          </div>
        </>
      ) : (
        <Button
          variant="success"
          onClick={onSubmit}
          disabled={!canSubmit || mutationLoading}
          disabledReason={mutationLoading ? undefined : submitBlockedReason}
          className="w-full h-12 rounded-xl font-semibold text-sm relative overflow-hidden group/btn">
          <div className="absolute inset-0 bg-gradient-to-r from-primary via-primary to-primary/90 opacity-90 group-hover/btn:opacity-100 transition-opacity" />
          <span className="relative flex items-center justify-center gap-2">
            {mutationLoading ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
            {mutationLoading ? t("page.cashier.processing") : t("page.cashier.confirmPayment")}
          </span>
        </Button>
      )}
      {canSaveOpenBill && (
        <OpenBillButton
          store={store}
          items={items}
          table={selectedTable}
          cashierId={cashierId}
          cashierName={cashierName}
          hasDiscount={hasOrderDiscount}
          onSaved={onBillSaved}
        />
      )}
    </div>
  );
};

CheckoutFooter.propTypes = {
  total: PropTypes.number,
  quote: PropTypes.object,
  formatPrice: PropTypes.func.isRequired,
  priceChange: PropTypes.object,
  onApplyServerPrices: PropTypes.func.isRequired,
  attemptBlocking: PropTypes.bool,
  attemptStatus: PropTypes.string,
  attempt: PropTypes.object,
  recordedOrder: PropTypes.object,
  mutationLoading: PropTypes.bool,
  onRetryAttempt: PropTypes.func.isRequired,
  onOpenRecordedOrder: PropTypes.func.isRequired,
  recovering: PropTypes.bool,
  onDiscardAttempt: PropTypes.func.isRequired,
  confirmDiscard: PropTypes.bool,
  qrisInvalidated: PropTypes.bool,
  qrisPending: PropTypes.bool,
  isQrisPayment: PropTypes.bool,
  renderReferenceField: PropTypes.func.isRequired,
  onClearPendingQris: PropTypes.func.isRequired,
  onQrisConfirm: PropTypes.func.isRequired,
  referenceTrimmed: PropTypes.string,
  canSubmit: PropTypes.bool,
  submitBlockedReason: PropTypes.string,
  onSubmit: PropTypes.func.isRequired,
  canSaveOpenBill: PropTypes.bool,
  store: PropTypes.any,
  items: PropTypes.array.isRequired,
  selectedTable: PropTypes.object,
  cashierId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  cashierName: PropTypes.string,
  hasOrderDiscount: PropTypes.bool,
  onBillSaved: PropTypes.func
};

export default CheckoutFooter;
