import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Percent, ShoppingBag } from "lucide-react";

const CheckoutOrderSummary = ({
  items,
  formatPrice,
  quote,
  quotedSubtotal,
  taxAmount,
  orderDiscount,
  pointsDiscount,
  matchedTier,
  selectedDiscount,
  total,
  quoteFailed,
  priceChangePending,
  quoteErrorMessage,
  refetchQuote,
  quoteCurrent
}) => {
  const { t } = useTranslation();

  return (
    <>
      {items.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-border/40 bg-background">
          <div className="flex items-center justify-between border-b border-border/40 px-4 py-2.5">
            <span className="flex items-center gap-1.5 text-sm font-semibold">
              <ShoppingBag size={14} className="text-muted-foreground" aria-hidden="true" />
              {t("page.cashier.checkoutItemsTitle")}
            </span>
            <span className="text-xs text-muted-foreground">
              {t("page.cashier.checkoutItemsCount", { count: items.length })}
            </span>
          </div>
          <ul className="max-h-36 divide-y divide-border/30 overflow-y-auto">
            {items.map((item, index) => {
              const lineTotal =
                Number(item.totalPrice) || Number(item.price) * Number(item.count) || 0;
              return (
                <li
                  key={item.cartKey || item.idProduct || index}
                  className="flex items-start justify-between gap-3 px-4 py-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {item.nameProduct}
                    </p>
                    {item.variantName && (
                      <p className="truncate text-xs text-muted-foreground">{item.variantName}</p>
                    )}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-medium tabular-nums text-foreground">
                      Rp {formatPrice(lineTotal)}
                    </p>
                    <p className="text-xs text-muted-foreground">×{item.count}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="bg-muted/40 rounded-xl p-4 border border-border/40 space-y-1.5">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">{t("page.cashier.subtotal")}</span>
          <span className="font-medium tabular-nums">
            {quote ? `Rp ${formatPrice(quotedSubtotal)}` : "…"}
          </span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">
            {t("page.cashier.tax")}
            {quote ? ` (${Math.round(Number(quote.taxRate) || 0)}%)` : ""}
          </span>
          <span className="font-medium tabular-nums">
            {quote ? `Rp ${formatPrice(taxAmount)}` : "…"}
          </span>
        </div>
        {orderDiscount > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <Percent size={12} aria-hidden="true" />
              {quote.discountSource === "tier"
                ? `${t("page.cashier.quote.tierDiscount")}${matchedTier?.name ? ` · ${matchedTier.name}` : ""}`
                : quote.discountSource === "campaign"
                  ? t("page.cashier.quote.campaignDiscount")
                  : selectedDiscount?.nameDiscount ||
                    selectedDiscount?.name ||
                    t("page.cashier.discount")}
            </span>
            <span className="font-medium text-emerald-600 dark:text-emerald-400 tabular-nums">
              -Rp {formatPrice(orderDiscount)}
            </span>
          </div>
        )}
        {pointsDiscount > 0 && (
          <div className="flex items-center justify-between text-sm">
            <span className="text-violet-600 dark:text-violet-400">
              {t("page.cashier.quote.pointsDiscount")}
            </span>
            <span className="font-medium text-violet-600 dark:text-violet-400 tabular-nums">
              -Rp {formatPrice(pointsDiscount)}
            </span>
          </div>
        )}
        <div className="border-t border-border/40 pt-1.5 mt-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold">{t("page.cashier.total")}</span>
            <span className="font-bold text-lg text-primary tabular-nums">
              {quote ? `Rp ${formatPrice(total)}` : "…"}
            </span>
          </div>
          {quoteFailed ? (
            <div
              role="alert"
              className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {priceChangePending ? (
                <span className="flex-1">
                  {t("page.cashier.priceChanged.title", "Prices changed")}
                </span>
              ) : (
                <>
                  <span className="flex-1">{quoteErrorMessage}</span>
                  <button
                    type="button"
                    onClick={() => refetchQuote()}
                    className="font-semibold underline underline-offset-2">
                    {t("page.cashier.quote.retry")}
                  </button>
                </>
              )}
            </div>
          ) : (
            !quoteCurrent &&
            items.length > 0 && (
              <p
                className="mt-1 text-xs text-muted-foreground"
                data-testid="checkout-quote-pending">
                {t("page.cashier.quote.updating")}
              </p>
            )
          )}
        </div>
      </div>
    </>
  );
};

CheckoutOrderSummary.propTypes = {
  items: PropTypes.array.isRequired,
  formatPrice: PropTypes.func.isRequired,
  quote: PropTypes.object,
  quotedSubtotal: PropTypes.number.isRequired,
  taxAmount: PropTypes.number,
  orderDiscount: PropTypes.number,
  pointsDiscount: PropTypes.number,
  matchedTier: PropTypes.object,
  selectedDiscount: PropTypes.object,
  total: PropTypes.number,
  quoteFailed: PropTypes.bool,
  priceChangePending: PropTypes.bool,
  quoteErrorMessage: PropTypes.string,
  refetchQuote: PropTypes.func.isRequired,
  quoteCurrent: PropTypes.bool
};

export default CheckoutOrderSummary;
