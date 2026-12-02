import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Check } from "lucide-react";

const CheckoutPaymentMethods = ({ paymentMethods, selectedPaymentKey, onSelect }) => {
  const { t } = useTranslation();

  return (
    <div>
      <p
        id="checkout-payment-method"
        className="block text-sm font-medium mb-2 text-muted-foreground">
        {t("page.cashier.paymentMethod")}
      </p>
      <div
        role="group"
        aria-labelledby="checkout-payment-method"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {paymentMethods.length === 0 ? (
          <p className="col-span-full text-sm text-muted-foreground text-center py-3">
            {t("page.cashier.noPaymentMethods")}
          </p>
        ) : (
          paymentMethods.map((method) => {
            const Icon = method.icon;
            const isSelected = selectedPaymentKey === method.key;
            return (
              <button
                type="button"
                key={method.key}
                onClick={() => onSelect(method.key)}
                className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all duration-200 ${
                  isSelected
                    ? "border-primary bg-primary/10 shadow-sm shadow-primary/10 scale-[1.02]"
                    : "border-border/50 bg-card/50 hover:border-border hover:bg-accent/50"
                }`}>
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center bg-gradient-to-br ${method.color} shadow-sm`}>
                  <Icon size={16} className="text-white" />
                </div>
                <span
                  className={`text-xs font-medium ${
                    isSelected ? "text-primary" : "text-muted-foreground"
                  }`}>
                  {method.label}
                </span>
                {isSelected && (
                  <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-primary flex items-center justify-center shadow-lg">
                    <Check size={10} className="text-primary-foreground" />
                  </div>
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

CheckoutPaymentMethods.propTypes = {
  paymentMethods: PropTypes.array.isRequired,
  selectedPaymentKey: PropTypes.string,
  onSelect: PropTypes.func.isRequired
};

export default CheckoutPaymentMethods;
