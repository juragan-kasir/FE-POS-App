import React from "react";
import PropTypes from "prop-types";
import { useTranslation } from "react-i18next";
import { Package } from "lucide-react";

// The recipe section of the product form, right under the choice that needs
// it ("Dibuat sesuai pesanan (resep)").
const ProductRecipeCard = ({ action = null, children }) => {
  const { t } = useTranslation();
  return (
    <div
      id="product-recipe"
      className="scroll-mt-24 bg-card rounded-xl shadow-sm border border-border p-6"
      data-testid="product-recipe-card">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-border mb-5">
        <div className="flex items-center gap-2">
          <Package size={18} className="text-primary" />
          <h3 className="text-base font-semibold text-foreground">
            {t("page.product.form.composition")}
          </h3>
        </div>
        {action}
      </div>
      {children}
    </div>
  );
};

ProductRecipeCard.propTypes = {
  action: PropTypes.node,
  children: PropTypes.node
};

export default ProductRecipeCard;
