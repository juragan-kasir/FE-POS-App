import React, { useRef } from "react";
import { useTranslation } from "react-i18next";
import { FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import ProductRecipeCosting from "@/page/product/ProductRecipeCosting";
import { costRatios, effectiveHpp, pickRecipeCosting } from "@/lib/recipe-costing";
import { isPortionUnit, recipeUnitLabel } from "@/lib/recipe-unit";
import { isInventoryItemMode } from "@/lib/inventory-mode";
import { useModuleOn } from "@/state/modules";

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
// Modal/HPP: one HPP behind the margin and food cost.
//   stocked         Harga Modal, typed.
//   recipe          the HPP of the recipe above, filled in and read-only. The
//                   typed estimate appears only while an ingredient has no
//                   purchase price, because only then is it used.
//   inventory item  `linkedCost`, the item's cost of one sold unit, read-only.
// `costing` is GET /bom/costing (null for a product not saved yet); `storeId`
// picks the outlet recipe; `draftCosting` is the recipe being typed.
const ProductPriceCostFields = ({
  form,
  costing = null,
  storeId = null,
  linkedCost = null,
  draftCosting = null,
  editRecipe = null
}) => {
  const { t } = useTranslation();
  const productionOn = useModuleOn("production");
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
  // Several outlet recipes at once: no single HPP to show, but all complete.
  const allAuto = !recipe && recipes.length > 0 && recipes.every((r) => r.status === "auto");
  // Asked for only when an ingredient has no purchase price (or a figure was
  // typed before). Once offered, it stays while it is being emptied or retyped.
  const estimateOffered = useRef(false);
  const recipeIncomplete = usesRecipe && status !== "auto" && !allAuto;
  const lacksPrice = (recipe ? [recipe] : recipes).some((r) => r.missingCost?.length > 0);
  if (recipeIncomplete && (lacksPrice || Number(costPrice) > 0)) {
    estimateOffered.current = true;
  }
  const showEstimate = recipeIncomplete && estimateOffered.current;
  const sellByRecipe = () => {
    form.setValue("inventoryMode", "make_to_order", { shouldDirty: true });
    // The recipe card opens above this field.
    setTimeout(() =>
      document.getElementById("product-recipe")?.scrollIntoView?.({ behavior: "smooth" })
    );
  };
  const recipeHint = allAuto ? "autoPerStore" : status === "auto" ? "autoHint" : "waitingRecipe";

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
      ) : usesRecipe && !showEstimate ? (
        <div className="space-y-2">
          <label htmlFor="product-recipe-hpp" className="text-sm font-medium leading-none">
            {t("page.recipeHpp.autoLabel", { unit: recipeUnitLabel(unit, t) })}
          </label>
          <div className="relative">
            <RupiahPrefix />
            <Input
              id="product-recipe-hpp"
              readOnly
              aria-readonly="true"
              data-testid="recipe-auto-hpp"
              className="pl-10 bg-muted/40"
              value={
                status === "auto"
                  ? Number(hpp).toLocaleString("id-ID", { maximumFractionDigits: 2 })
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
          <p className="text-xs text-muted-foreground">{t(`page.recipeHpp.${recipeHint}`)}</p>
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
              {!usesRecipe && productionOn && recipes.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  {t("page.recipeHpp.manualHint")}{" "}
                  <button
                    type="button"
                    onClick={sellByRecipe}
                    className="font-medium text-primary underline-offset-2 hover:underline">
                    {t("page.recipeHpp.useRecipe")}
                  </button>
                </p>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
      )}
      {/* A product sold from its own stock can still have a recipe: its HPP is
          what the Harga Modal above can be checked against. A recipe product
          shows it in the recipe card instead. */}
      {!linked && !usesRecipe && recipes.length > 0 && (
        <div className="md:col-span-2 p-4 rounded-lg border border-border bg-muted/10 space-y-4">
          <ProductRecipeCosting form={form} costing={costing} storeId={storeId} />
          <p className="text-xs text-muted-foreground">{t("page.recipeHpp.stockedNote")}</p>
          {editRecipe}
        </div>
      )}
    </>
  );
};

export default ProductPriceCostFields;
