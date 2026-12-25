import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { formatQuantity } from "@/utils/quantity";
import { stockUnitOf, unitConversion } from "./poForm";

// Says what the line adds to stock: 5 pack = 50 lembar. A unit the
// ingredient does not know asks for the pack size instead of assuming 1.
const PoConversionHint = ({ item, ingredient }) => {
  const { t } = useTranslation();
  const unit = item.unit || "pcs";
  if (!ingredient) {
    return (
      <p className="text-xs text-muted-foreground text-center mt-0.5">
        {t("page.purchaseOrder.add.conversionPlaceholder", { unit })}
      </p>
    );
  }
  const base = stockUnitOf(ingredient);
  const conversion = Number(item.conversionToBase) || 1;
  if (unitConversion(ingredient, unit) === null && conversion === 1) {
    return (
      <p className="text-xs text-amber-700 dark:text-amber-400 text-center mt-0.5">
        {t("page.purchaseOrder.add.conversionAsk", { unit, base })}
      </p>
    );
  }
  return (
    <p className="text-xs text-muted-foreground text-center mt-0.5">
      {t("page.purchaseOrder.add.conversionResult", {
        qty: formatQuantity(item.qty),
        unit,
        total: formatQuantity((Number(item.qty) || 0) * conversion),
        base
      })}
    </p>
  );
};

PoConversionHint.propTypes = {
  item: PropTypes.object.isRequired,
  ingredient: PropTypes.object
};

export default PoConversionHint;
