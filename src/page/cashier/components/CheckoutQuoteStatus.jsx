import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";

// Shown under the checkout tabs: a failed or pending quote blocks payment,
// so its message and retry button must be visible from every tab.
const CheckoutQuoteStatus = ({
  hasItems,
  quoteFailed,
  priceChangePending,
  quoteErrorMessage,
  refetchQuote,
  quoteCurrent
}) => {
  const { t } = useTranslation();

  if (quoteFailed) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
        {priceChangePending ? (
          <span className="flex-1">{t("page.cashier.priceChanged.title", "Prices changed")}</span>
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
    );
  }
  if (quoteCurrent || !hasItems) return null;
  return (
    <p className="text-xs text-muted-foreground" data-testid="checkout-quote-pending">
      {t("page.cashier.quote.updating")}
    </p>
  );
};

CheckoutQuoteStatus.propTypes = {
  hasItems: PropTypes.bool,
  quoteFailed: PropTypes.bool,
  priceChangePending: PropTypes.bool,
  quoteErrorMessage: PropTypes.string,
  refetchQuote: PropTypes.func.isRequired,
  quoteCurrent: PropTypes.bool
};

export default CheckoutQuoteStatus;
