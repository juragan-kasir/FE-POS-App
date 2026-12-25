import React from "react";
import PropTypes from "prop-types";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { FieldError } from "@/components/ui/field-error";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import RecipeHppSummary from "@/components/organism/RecipeHppSummary";
import RecipeYieldField from "@/components/organism/RecipeYieldField";
import { productUnitOptions } from "@/page/product/productUnits";
import { emptyRecipeLine } from "@/lib/recipe-draft";
import { ingredientBaseUnitCost } from "@/lib/recipe-costing";
import { formatUnitCost } from "@/lib/format";
import { formatQuantity, parseDecimalQuantity } from "@/utils/quantity";

// "1.000 gram = 1 kg": people buy per kg but a recipe counts in grams.
const purchaseUnitText = (ingredient, qty) => {
  const factor = Number(ingredient?.conversionFactor);
  if (qty == null || !(factor > 1) || ingredient.unit === ingredient.baseUnit) return "";
  return `= ${formatQuantity(qty / factor)} ${ingredient.unit}`;
};

// Ingredients and yield of a product that is being created, with its live
// HPP. Saved as the product's BOM right after the product itself.
const RecipeDraftEditor = ({
  draft,
  onChange,
  ingredients,
  loading = false,
  unit,
  onUnitChange,
  costing
}) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const byId = new Map(ingredients.map((i) => [String(i.id), i]));
  const setLine = (idx, patch) =>
    onChange({ ...draft, lines: draft.lines.map((l, i) => (i === idx ? { ...l, ...patch } : l)) });

  if (!loading && ingredients.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        {t("page.product.form.recipeDraft.noIngredients")}{" "}
        <button
          type="button"
          onClick={() => navigate("/add-ingredient")}
          className="font-medium text-primary underline-offset-2 hover:underline">
          {t("page.product.form.recipeDraft.addIngredient")}
        </button>
      </p>
    );
  }

  return (
    <div className="space-y-4" data-testid="recipe-draft">
      <p className="text-xs text-muted-foreground">{t("page.product.form.recipeDraft.hint")}</p>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="recipe-sold-unit">{t("page.product.form.recipeDraft.soldPer")}</Label>
          <Combobox
            id="recipe-sold-unit"
            options={productUnitOptions(t)}
            value={unit}
            onChange={onUnitChange}
            placeholder={t("page.product.form.recipeDraft.soldPer")}
            searchPlaceholder={t("page.product.form.unitSearch")}
          />
          <p className="text-xs text-muted-foreground">
            {t("page.product.form.recipeDraft.soldPerHint")}
          </p>
        </div>
        <RecipeYieldField
          unit={unit}
          value={draft.yieldQty}
          onChange={(yieldQty) => onChange({ ...draft, yieldQty })}
        />
      </div>

      <ul className="space-y-2">
        {draft.lines.map((line, idx) => {
          const ingredient = byId.get(String(line.ingredientId));
          const qty = parseDecimalQuantity(line.qty);
          const baseUnit = ingredient?.baseUnit || ingredient?.unit;
          const unitCost = ingredientBaseUnitCost(ingredient);
          return (
            <li
              key={idx}
              className="grid grid-cols-[1fr_auto] gap-2 rounded-lg border border-border p-3 md:grid-cols-[1fr_180px_140px_auto] md:items-start">
              <Combobox
                options={[
                  { value: "", label: t("page.bom.add.form.selectIngredient") },
                  ...ingredients.map((i) => ({ value: String(i.id), label: i.name }))
                ]}
                value={line.ingredientId}
                onChange={(ingredientId) => setLine(idx, { ingredientId })}
                loading={loading}
                placeholder={t("page.bom.add.form.selectIngredient")}
                searchPlaceholder={t("common.search")}
              />
              <button
                type="button"
                aria-label={t("common.delete")}
                disabled={draft.lines.length <= 1 && !line.ingredientId}
                onClick={() => {
                  const lines = draft.lines.filter((_, i) => i !== idx);
                  onChange({ ...draft, lines: lines.length ? lines : [emptyRecipeLine()] });
                }}
                className="flex h-10 w-10 items-center justify-center text-muted-foreground hover:text-destructive disabled:opacity-20 md:order-last">
                <Trash2 size={16} />
              </button>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Input
                    inputMode="decimal"
                    aria-label={t("page.bom.add.table.qty")}
                    value={line.qty}
                    onChange={(e) => setLine(idx, { qty: e.target.value })}
                    placeholder={t("page.bom.add.placeholder.qty")}
                  />
                  <span className="shrink-0 text-sm text-muted-foreground">{baseUnit || "-"}</span>
                </div>
                {ingredient && (
                  <p className="text-xs text-muted-foreground">
                    {purchaseUnitText(ingredient, qty)}
                  </p>
                )}
                <FieldError
                  message={
                    ingredient && line.qty !== "" && qty == null
                      ? t("page.bom.add.validation.qtyPositive")
                      : undefined
                  }
                />
              </div>
              <p className="self-center text-right text-sm md:pt-2.5 md:self-start">
                {ingredient && qty != null
                  ? unitCost > 0
                    ? formatUnitCost(unitCost * qty)
                    : t("page.recipeHpp.noPrice")
                  : ""}
              </p>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-1"
        onClick={() => onChange({ ...draft, lines: [...draft.lines, emptyRecipeLine()] })}>
        <Plus size={14} /> {t("page.bom.add.form.addRow")}
      </Button>
      {costing && (
        <RecipeHppSummary
          costing={costing}
          unit={unit}
          className="rounded-lg border border-border bg-muted/10 p-4"
        />
      )}
    </div>
  );
};

RecipeDraftEditor.propTypes = {
  draft: PropTypes.object.isRequired,
  onChange: PropTypes.func.isRequired,
  ingredients: PropTypes.array.isRequired,
  loading: PropTypes.bool,
  unit: PropTypes.string,
  onUnitChange: PropTypes.func.isRequired,
  costing: PropTypes.object
};

export default RecipeDraftEditor;
