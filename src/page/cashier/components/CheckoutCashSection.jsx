import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { AlertCircle, RotateCcw } from "lucide-react";
import { formatRupiah } from "@/lib/format";

// Highlighted only when it is the amount in the field: "Uang Pas" used to
// look chosen while the field was still empty.
const quickButtonClass = (selected) =>
  `rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all ${
    selected
      ? "border-primary/30 bg-primary/10 text-primary hover:bg-primary/15"
      : "border-border/50 bg-accent/50 hover:border-border hover:bg-accent"
  }`;

const CheckoutCashSection = ({
  cashInputRef,
  cashAmount,
  setCashAmount,
  setFullPayment,
  applyFullPayment,
  paymentMethod,
  canSubmit,
  mutationLoading,
  isSubmittingRef,
  handleSubmit,
  cashAmountNum,
  remainingTotal,
  change,
  fullPayment,
  total,
  quickAmounts
}) => {
  const { t } = useTranslation();

  return (
    <div className="bg-muted/30 rounded-xl p-4 border border-border/40 space-y-3">
      <div className="flex items-center justify-between">
        <label htmlFor="checkout-cash-amount" className="text-sm font-medium text-muted-foreground">
          {t("page.cashier.cashAmount")}
        </label>
        <button
          type="button"
          onClick={applyFullPayment}
          className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary/80 transition-colors">
          <RotateCcw size={12} />
          {t("page.cashier.roundUp")}
        </button>
      </div>
      <div className="relative">
        <input
          id="checkout-cash-amount"
          ref={cashInputRef}
          type="text"
          value={cashAmount ? formatRupiah(cashAmount) : ""}
          onChange={(e) => {
            setCashAmount(e.target.value.replace(/[^0-9]/g, ""));
            setFullPayment(false);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            if (e.nativeEvent?.isComposing || e.isComposing) return;
            if (paymentMethod !== "cash") return;
            if (!canSubmit || mutationLoading || isSubmittingRef.current) return;
            e.preventDefault();
            handleSubmit();
          }}
          placeholder="Rp 0"
          className="w-full h-12 px-4 text-lg font-bold rounded-xl bg-accent/50 border border-border/60 outline-none focus:border-primary/50 transition-colors text-right"
          inputMode="numeric"
        />
      </div>
      {cashAmountNum > 0 && remainingTotal > 0 && cashAmountNum < remainingTotal && (
        <div className="flex items-center gap-1.5 text-xs text-destructive bg-destructive/5 rounded-lg px-3 py-2">
          <AlertCircle size={12} />
          {t("page.cashier.insufficientCash")}
        </div>
      )}
      {cashAmountNum >= remainingTotal && (
        <div className="flex items-center justify-between text-sm bg-emerald-500/5 rounded-lg px-3 py-2">
          <span className="text-emerald-500 font-medium">{t("page.cashier.change")}</span>
          <span className="font-bold text-emerald-500">{formatRupiah(change)}</span>
        </div>
      )}
      {!fullPayment && (
        <div className="flex flex-wrap gap-1.5">
          {total > 0 && (
            <button
              type="button"
              onClick={() => {
                setCashAmount(String(total));
                setFullPayment(false);
              }}
              aria-pressed={cashAmountNum === total}
              className={quickButtonClass(cashAmountNum === total)}>
              {t("page.cashier.exactCash")}
            </button>
          )}
          {quickAmounts.map((amt) => (
            <button
              key={amt}
              type="button"
              onClick={() => {
                setCashAmount(String(amt));
                setFullPayment(false);
              }}
              aria-pressed={cashAmountNum === amt}
              className={quickButtonClass(cashAmountNum === amt)}>
              {formatRupiah(amt)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

CheckoutCashSection.propTypes = {
  cashInputRef: PropTypes.oneOfType([PropTypes.func, PropTypes.object]).isRequired,
  cashAmount: PropTypes.string,
  setCashAmount: PropTypes.func.isRequired,
  setFullPayment: PropTypes.func.isRequired,
  applyFullPayment: PropTypes.func.isRequired,
  paymentMethod: PropTypes.string,
  canSubmit: PropTypes.bool,
  mutationLoading: PropTypes.bool,
  isSubmittingRef: PropTypes.object.isRequired,
  handleSubmit: PropTypes.func.isRequired,
  cashAmountNum: PropTypes.number,
  remainingTotal: PropTypes.number,
  change: PropTypes.number,
  fullPayment: PropTypes.bool,
  total: PropTypes.number,
  quickAmounts: PropTypes.array.isRequired
};

export default CheckoutCashSection;
