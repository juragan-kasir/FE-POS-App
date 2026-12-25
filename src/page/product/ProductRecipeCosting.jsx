import React from "react";
import PropTypes from "prop-types";
import RecipeHppSummary from "@/components/organism/RecipeHppSummary";
import { costRatios, effectiveHpp, pickRecipeCosting } from "@/lib/recipe-costing";
import { usesRecipeMode } from "@/lib/inventory-mode";

// The saved outlet recipe(s) with what each ingredient costs, re-derived from
// the form's current price and estimate so it moves with what is being typed.
const ProductRecipeCosting = ({ form, costing, storeId = null }) => {
  const inventoryMode = form.watch("inventoryMode") || "stocked";
  const usesRecipe = usesRecipeMode(inventoryMode);
  const price = form.watch("price");
  const costPrice = form.watch("costPrice");
  const unit = form.watch("unit");
  const recipe = pickRecipeCosting(costing, storeId);
  const rows = recipe ? [recipe] : costing?.recipes || [];
  return rows.map((row) => {
    const { hpp, status } = effectiveHpp({
      inventoryMode: usesRecipe ? inventoryMode : "make_to_order",
      costPrice: usesRecipe ? costPrice : null,
      recipe: row
    });
    return (
      <RecipeHppSummary
        key={row.bomId ?? "recipe"}
        costing={{ ...row, status, hppPerPortion: hpp, ...costRatios(hpp, price) }}
        storeName={recipe ? undefined : row.storeName}
        unit={unit}
        showLines
      />
    );
  });
};

ProductRecipeCosting.propTypes = {
  form: PropTypes.object.isRequired,
  costing: PropTypes.object,
  storeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number])
};

export default ProductRecipeCosting;
