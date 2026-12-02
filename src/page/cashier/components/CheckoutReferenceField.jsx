import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { AlertCircle } from "lucide-react";
import { MAX_REFERENCE_LENGTH } from "@/utils/payment";

const CheckoutReferenceField = ({ isOtherMethod, value, onChange, refused, duplicate }) => {
  const { t } = useTranslation();

  return (
    <div className="space-y-1">
      <label htmlFor="checkout-payment-reference" className="text-sm font-medium">
        {t(
          isOtherMethod
            ? "page.cashier.collectPayment.reference.otherLabel"
            : "page.cashier.collectPayment.reference.label"
        )}
      </label>
      <input
        id="checkout-payment-reference"
        value={value}
        maxLength={MAX_REFERENCE_LENGTH}
        autoComplete="off"
        placeholder={t(
          isOtherMethod
            ? "page.cashier.collectPayment.reference.otherPlaceholder"
            : "page.cashier.collectPayment.reference.placeholder"
        )}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={refused || undefined}
        aria-describedby="checkout-payment-reference-hint"
        className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
      />
      {refused ? (
        <p
          id="checkout-payment-reference-hint"
          role="alert"
          className="flex items-start gap-1.5 text-sm text-destructive">
          <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {t(
            duplicate
              ? "page.cashier.collectPayment.reference.duplicate"
              : isOtherMethod
                ? "page.cashier.collectPayment.reference.otherRequired"
                : "page.cashier.collectPayment.reference.required"
          )}
        </p>
      ) : (
        <p id="checkout-payment-reference-hint" className="text-xs text-muted-foreground">
          {t(
            isOtherMethod
              ? "page.cashier.collectPayment.reference.otherHint"
              : "page.cashier.collectPayment.reference.hint"
          )}
        </p>
      )}
    </div>
  );
};

CheckoutReferenceField.propTypes = {
  isOtherMethod: PropTypes.bool,
  value: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  refused: PropTypes.bool,
  duplicate: PropTypes.bool
};

export default CheckoutReferenceField;
