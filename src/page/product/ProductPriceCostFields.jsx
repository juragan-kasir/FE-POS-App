import React from "react";
import { useTranslation } from "react-i18next";
import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import RecipeHppSummary from "@/components/organism/RecipeHppSummary";
import { costRatios, effectiveHpp, pickRecipeCosting } from "@/lib/recipe-costing";
import { isPortionUnit } from "@/lib/recipe-unit";
import { isInventoryItemMode } from "@/lib/inventory-mode";

const rupiahInputProps = (field) => ({
  type: "text",
  inputMode: "numeric",
  placeholder: "0",
  className: "pl-10",
  value: field.value ? Number(field.value).toLocaleString("id-ID") : "",
  onChange: (e) => {
    const raw = e.target.value.replace(/[^0-9]/g, "");
    field.onChange(raw ? Number(raw) : "");
  }
});

const RupiahPrefix = () => (
  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-medium">
    Rp
  </span>
);

const Chip = ({ className, children }) => (
  <span
    className={`absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold px-1.5 py-0.5 rounded ${className}`}>
    {children}
  </span>
);

// Selling price + cost of the product form (Add/Edit Produk). BRD Harga
// Modal/HPP: one HPP behind the margin and food cost. A 'stocked' product
// costs its Harga Modal; any other mode costs its outlet recipe, shown
// read-only, and the manual figure is only a provisional estimate used
// until the recipe is complete. `costing` is GET /bom/costing (null for a
// product not saved yet); `storeId` picks the outlet recipe to show.
// A finished good linked to an inventory item (BRD FR-02) has no cost of its
// own: `linkedCost` is the item's cost of one sold unit, shown read-only.
// `draftCosting` is the live HPP of the recipe typed on Tambah Produk;
// `editRecipe` opens the saved one.
const ProductPriceCostFields = ({
  form,
  costing = null,
  storeId = null,
  linkedCost = null,
  draftCosting = null,
  editRecipe = null
}) => {
  const { t } = useTranslation();
  const inventoryMode = form.watch("inventoryMode") || "stocked";
  const linked = isInventoryItemMode(inventoryMode);
  const usesRecipe = inventoryMode !== "stocked" && !linked;
  const price = form.watch("price");
  const costPrice = form.watch("costPrice");
  const recipes = costing?.recipes || [];
  const unit = form.watch("unit");
  const recipe = pickRecipeCosting(costing, storeId) || draftCosting;
  const { hpp, status } = linked
    ? { hpp: linkedCost, status: linkedCost != null ? "auto" : "unavailable" }
    : effectiveHpp({ inventoryMode, costPrice, recipe });
  const { foodCostPercent, marginPercent } = costRatios(hpp, price);
  const estimated = status === "provisional";
  // The live summary for the recipe shown, re-derived from the form's
  // current price and estimate so it moves with what is being typed.
  const liveRecipe = (row) => {
    const rowHpp = effectiveHpp({
      inventoryMode: usesRecipe ? inventoryMode : "make_to_order",
      costPrice: usesRecipe ? costPrice : null,
      recipe: row
    });
    return {
      ...row,
      status: rowHpp.status,
      hppPerPortion: rowHpp.hpp,
      ...costRatios(rowHpp.hpp, price)
    };
  };

  return (
    <>
      <FormField
        control={form.control}
        name="price"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              {t("page.product.form.price")}
              {!isPortionUnit(unit) && ` / ${unit}`} <span className="text-destructive">*</span>
            </FormLabel>
            <div className="relative">
              <RupiahPrefix />
              <Input {...rupiahInputProps(field)} />
              {marginPercent != null && (
                <Chip className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  <span data-testid="price-margin-chip">
                    {t(
                      estimated
                        ? "page.recipeHpp.marginChipEstimated"
                        : "page.recipeHpp.marginChip",
                      {
                        value: Math.round(marginPercent)
                      }
                    )}
                  </span>
                </Chip>
              )}
            </div>
            <FormMessage />
          </FormItem>
        )}
      />
      {linked ? (
        <div className="space-y-2">
          <p className="text-sm font-medium leading-none">
            {t("page.product.form.inventoryLink.costLabel")}
          </p>
          <div className="relative">
            <RupiahPrefix />
            <Input
              readOnly
              aria-readonly="true"
              data-testid="linked-cost"
              className="pl-10 bg-muted/40"
              value={
                linkedCost != null
                  ? Number(linkedCost).toLocaleString("id-ID", { maximumFractionDigits: 2 })
                  : ""
              }
              placeholder="-"
            />
            {foodCostPercent != null && (
              <Chip className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                <span data-testid="cost-food-cost-chip">
                  {t("page.recipeHpp.foodCostChip", { value: Math.round(foodCostPercent) })}
                </span>
              </Chip>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {t(
              linkedCost != null
                ? "page.product.form.inventoryLink.costHint"
                : "page.product.form.inventoryLink.costMissing"
            )}
          </p>
        </div>
      ) : (
        <FormField
          control={form.control}
          name="costPrice"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t(usesRecipe ? "page.recipeHpp.estimateLabel" : "page.product.form.costPrice")}
              </FormLabel>
              <div className="relative">
                <RupiahPrefix />
                <Input {...rupiahInputProps(field)} />
                {foodCostPercent != null && (!usesRecipe || estimated) && (
                  <Chip className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400">
                    <span data-testid="cost-food-cost-chip">
                      {t("page.recipeHpp.foodCostChip", { value: Math.round(foodCostPercent) })}
                    </span>
                  </Chip>
                )}
              </div>
              {usesRecipe && (
                <p className="text-xs text-muted-foreground">{t("page.recipeHpp.estimateHint")}</p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
      )}
      {/* The recipe stays visible in "Stok produk jadi" too: its HPP is what the
          Harga Modal above can be checked against. */}
      {!linked && (usesRecipe || recipe || recipes.length > 0) && (
        <div className="md:col-span-2 p-4 rounded-lg border border-border bg-muted/10 space-y-4">
          {!costing && !recipe && (
            <p className="text-sm text-muted-foreground">{t("page.recipeHpp.afterSave")}</p>
          )}
          {costing && recipes.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("page.recipeHpp.noRecipe")}</p>
          )}
          {recipe ? (
            <RecipeHppSummary costing={liveRecipe(recipe)} unit={unit} showLines />
          ) : (
            recipes.map((row) => (
              <RecipeHppSummary
                key={row.bomId}
                costing={liveRecipe(row)}
                storeName={row.storeName}
                unit={unit}
                showLines
              />
            ))
          )}
          {!usesRecipe && recipe && (
            <p className="text-xs text-muted-foreground">{t("page.recipeHpp.stockedNote")}</p>
          )}
          {editRecipe}
        </div>
      )}
    </>
  );
};

export default ProductPriceCostFields;
