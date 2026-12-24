import { parseDecimalQuantity } from "@/utils/quantity";
import { MAX_YIELD } from "@/lib/recipe-unit";

// The recipe typed on Tambah Produk before the product exists. It is not
// saved on the product: once the product has an id it becomes its BOM, the
// single source of the recipe (BA finding #3).
export const emptyRecipeLine = () => ({ ingredientId: "", qty: "" });
export const emptyRecipeDraft = () => ({ yieldQty: 1, lines: [emptyRecipeLine()] });

const picked = (draft) => (draft?.lines || []).filter((l) => l.ingredientId);
export const hasRecipeDraft = (draft) => picked(draft).length > 0;

// A half-filled line (an ingredient without a usable quantity, or a quantity
// without an ingredient) or an unusable yield: the product is not saved until
// it is fixed, so no line is silently dropped.
const started = (draft) => (draft?.lines || []).filter((l) => l.ingredientId || l.qty !== "");
export const isRecipeDraftInvalid = (draft) =>
  started(draft).length > 0 &&
  (started(draft).some((l) => !l.ingredientId || parseDecimalQuantity(l.qty) == null) ||
    !(Number(draft.yieldQty) >= 1) ||
    Number(draft.yieldQty) > MAX_YIELD);

export const recipeDraftLines = (draft) =>
  picked(draft)
    .map((l) => ({ ingredientId: Number(l.ingredientId), qty: parseDecimalQuantity(l.qty) }))
    .filter((l) => l.qty != null);

// Body of POST /bom/add. A line's unit is the ingredient's stock unit: the
// server refuses any other.
export const recipeDraftPayload = ({
  draft,
  productId,
  store,
  ingredientById,
  status,
  userId
}) => ({
  store: Number(store),
  productId: Number(productId),
  totalQty: Number(draft.yieldQty),
  status,
  createdBy: userId,
  lines: recipeDraftLines(draft).map((l) => {
    const ingredient = ingredientById.get(l.ingredientId);
    return { ...l, unit: ingredient?.baseUnit || ingredient?.unit || "pcs" };
  })
});
