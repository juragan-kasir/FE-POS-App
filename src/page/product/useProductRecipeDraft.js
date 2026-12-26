import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { addBom } from "@/services/bom";
import { useLinkItems } from "@/page/product/InventoryLinkField";
import { markSaved } from "@/lib/unsaved-changes-store";
import {
  emptyRecipeDraft,
  emptyRecipeLine,
  hasRecipeDraft,
  isRecipeDraftInvalid,
  recipeDraftLines,
  recipeDraftPayload
} from "@/lib/recipe-draft";
import { recipeCosting } from "@/lib/recipe-costing";
import { largerUnit } from "@/lib/recipe-unit";

// The first recipe of a product, typed on the product form (Tambah Produk, or
// Edit Produk while the product has no BOM yet). It is saved as the BOM right
// after the product. Ingredients belong to one outlet, hence `store`.
// `startWith` is an ingredient already in the recipe when the form opens.
export const useProductRecipeDraft = ({ form, store, enabled, userId, startWith = "" }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const active = enabled && !!store;
  const [draft, setDraft] = useState(() =>
    startWith
      ? {
          ...emptyRecipeDraft(),
          lines: [{ ...emptyRecipeLine(), ingredientId: String(startWith) }]
        }
      : emptyRecipeDraft()
  );
  const { items: ingredients, isLoading } = useLinkItems(active ? String(store) : "");
  const draftStore = useRef(store);
  useEffect(() => {
    if (draftStore.current === store) return;
    draftStore.current = store;
    setDraft(emptyRecipeDraft());
  }, [store]);

  const ingredientById = new Map(ingredients.map((i) => [Number(i.id), i]));
  const filled = active && hasRecipeDraft(draft);
  const costing = filled
    ? recipeCosting({
        lines: recipeDraftLines(draft),
        ingredientById,
        yieldQty: draft.yieldQty,
        estimate: form.watch("costPrice"),
        price: form.watch("price")
      })
    : null;

  const changeUnit = (unit) => {
    // A batch of a drink sold per ml starts at 1 liter, not 1 ml.
    const batch = (u) => largerUnit(u)?.factor || 1;
    if (Number(draft.yieldQty) === batch(form.getValues("unit"))) {
      setDraft({ ...draft, yieldQty: batch(unit) });
    }
    form.setValue("unit", unit, { shouldDirty: true });
    if (["pcs", "gram", "ml", "cm", "buah"].includes(unit)) {
      form.setValue("baseUnit", unit, { shouldDirty: true });
      form.setValue("conversionFactor", 1, { shouldDirty: true });
    }
  };

  // The product is saved by now: a refused recipe must not read as a failed
  // product, so it says what is left to do and where.
  const save = async (productId, status) => {
    if (!filled || !productId) return;
    markSaved();
    try {
      await addBom(recipeDraftPayload({ draft, productId, store, ingredientById, status, userId }));
      queryClient.invalidateQueries(["bom-list"]);
      queryClient.invalidateQueries(["bom-for-product"]);
      queryClient.invalidateQueries(["bom-costing"]);
    } catch (err) {
      toast.error(t("page.product.form.recipeDraft.failed"), {
        description: err?.response?.data?.message || err.message,
        duration: 15000,
        action: {
          label: t("page.product.form.createBom"),
          onClick: () => navigate(`/bom/add?productId=${productId}`)
        }
      });
    }
  };

  return {
    active,
    filled,
    invalid: active && isRecipeDraftInvalid(draft),
    costing,
    save,
    editorProps: {
      draft,
      onChange: setDraft,
      ingredients,
      loading: isLoading,
      unit: form.watch("unit"),
      onUnitChange: changeUnit,
      costing
    }
  };
};
