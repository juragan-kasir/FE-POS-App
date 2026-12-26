import { largerUnit } from "@/lib/recipe-unit";
import { parseDecimalQuantity } from "@/utils/quantity";

const round4 = (n) => Math.round(n * 1e4) / 1e4;

export const factorOf = (ingredient) => Number(ingredient?.conversionFactor) || 1;

// Cost of one base unit, the same rule as the BE (itemCostService): the
// exact average counts while it still agrees with the whole-rupiah price.
export const baseUnitCost = (ingredient) => {
  const price = Number(ingredient?.costPrice) || 0;
  const factor = factorOf(ingredient);
  const exact = Number(ingredient?.exactBaseCost) || 0;
  return exact > 0 && Math.round(exact * factor) === Math.round(price) ? exact : price / factor;
};

// Bought per kg, counted per gram: the quantity can be typed in either.
export const hasTwoUnits = (ingredient) =>
  Boolean(ingredient) && ingredient.unit !== ingredient.baseUnit && factorOf(ingredient) > 1;

// Units a quantity can be typed in, with how many base units each holds: the
// buying unit, the larger everyday one (10 liter of a drink kept in ml) and
// the base unit itself.
export const entryUnits = (ingredient) => {
  if (!ingredient) return [];
  const { unit, baseUnit } = ingredient;
  const units = hasTwoUnits(ingredient) ? [{ unit, factor: factorOf(ingredient) }] : [];
  const larger = largerUnit(baseUnit);
  if (larger && !units.some((u) => u.unit.toLowerCase() === larger.unit)) units.push(larger);
  return [...units, { unit: baseUnit, factor: 1 }];
};

// A typed quantity in the ingredient's base unit; null while unusable.
export const toBaseQty = ({ qty, unit }, ingredient) => {
  const value = parseDecimalQuantity(qty);
  if (value === null || !ingredient) return null;
  const picked = entryUnits(ingredient).find((u) => u.unit === unit);
  return round4(value * (picked?.factor ?? factorOf(ingredient)));
};

/**
 * Live preview of a run while it is typed; the server decides the final
 * numbers. Rows carry their ingredient: [{ ingredient, qty, unit }].
 */
export const previewProcessing = ({ inputs, outputs, extraCosts }) => {
  const used = inputs.map((row) => {
    const baseQty = toBaseQty(row, row.ingredient);
    const cost = baseQty === null ? 0 : baseQty * baseUnitCost(row.ingredient);
    return {
      baseQty,
      cost,
      stockAfter: baseQty === null ? null : round4(Number(row.ingredient.stock) - baseQty),
      short: baseQty !== null && baseQty > Number(row.ingredient.stock),
      unpriced: Boolean(row.ingredient) && !(baseUnitCost(row.ingredient) > 0)
    };
  });
  const materialCost = used.reduce((sum, row) => sum + row.cost, 0);
  const extraCost = extraCosts.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const totalCost = materialCost + extraCost;

  const sized = outputs.map((row) => ({
    qty: toBaseQty(row, row.ingredient) || 0,
    rejectQty: toBaseQty({ ...row, qty: row.rejectQty }, row.ingredient) || 0,
    weight: (outputs.length > 1 && parseDecimalQuantity(row.weight)) || 1
  }));
  const shares = sized.reduce((sum, row) => sum + row.qty * row.weight, 0);
  const made = sized.map((row, i) => {
    const unitCost = shares > 0 && row.qty > 0 ? (totalCost * row.weight) / shares : null;
    const { ingredient } = outputs[i];
    const stock = Math.max(0, Number(ingredient?.stock) || 0);
    const before = baseUnitCost(ingredient);
    const mixes = unitCost !== null && stock > 0 && before > 0;
    return {
      qty: row.qty,
      rejectQty: row.rejectQty,
      // Its part of the total cost.
      cost: unitCost === null ? 0 : unitCost * row.qty,
      stockAfter: stock + row.qty,
      unitCost,
      // What a piece costs once these join the ones still in stock.
      averageCost: mixes ? (stock * before + row.qty * unitCost) / (stock + row.qty) : unitCost
    };
  });

  const pieces = sized.reduce((sum, row) => sum + row.qty, 0);
  const main = inputs[0]?.ingredient;
  const mainQty = used[0]?.baseQty ? used[0].baseQty / factorOf(main) : 0;
  return {
    inputs: used,
    outputs: made,
    materialCost,
    extraCost,
    totalCost,
    pieces,
    yieldPerUnit: mainQty > 0 && pieces > 0 ? round4(pieces / mainQty) : null,
    mainUnit: main?.unit || ""
  };
};

// Today's yield next to the usual one, in percent; null without history.
export const yieldDifference = (yieldPerUnit, usual) =>
  yieldPerUnit && usual > 0 ? Math.round((yieldPerUnit / usual - 1) * 100) : null;

// Earlier runs of the same material into the same results.
export const findUsualYield = (summary, mainId, outputIds) => {
  const wanted = [...outputIds].sort((a, b) => a - b).join();
  return (
    (summary || []).find(
      (group) =>
        group.mainIngredientId === mainId &&
        group.outputs
          .map((output) => output.ingredientId)
          .sort((a, b) => a - b)
          .join() === wanted
    ) || null
  );
};
