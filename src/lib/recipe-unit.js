// A recipe's yield is counted in the unit its product is sold in: portions
// for a dish, ml for a drink sold by volume (client note 2026-12-25: 1 kg of
// ginger is cooked into 10 liters and sold per ml).
export const MAX_YIELD = 1000000;

// The larger unit people measure a batch in: 10 liters, not 10.000 ml.
const LARGER_UNIT = {
  ml: { unit: "liter", factor: 1000 },
  gram: { unit: "kg", factor: 1000 },
  cm: { unit: "meter", factor: 100 }
};

export const largerUnit = (unit) => LARGER_UNIT[unit] || null;

// Pieces read as portions, as they always did on the recipe screens; any
// other unit is shown by its own name.
export const isPortionUnit = (unit) => !unit || ["pcs", "porsi", "item", "unit"].includes(unit);

export const recipeUnitLabel = (unit, t, { many = false } = {}) =>
  isPortionUnit(unit) ? t(many ? "page.recipeHpp.portions" : "page.recipeHpp.portion") : unit;

// Units the yield can be typed in, with how many sold units each one holds.
export const yieldEntryUnits = (unit) => {
  const larger = largerUnit(unit);
  return larger
    ? [
        { value: larger.unit, factor: larger.factor },
        { value: unit, factor: 1 }
      ]
    : [{ value: unit || "pcs", factor: 1 }];
};

// How to show a stored yield: 10000 ml → 10 liter, 250 ml → 250 ml.
export const yieldEntry = (yieldQty, unit) => {
  const qty = Math.max(Number(yieldQty) || 1, 1);
  const larger = largerUnit(unit);
  return larger && qty >= larger.factor && qty % larger.factor === 0
    ? { amount: qty / larger.factor, entryUnit: larger.unit }
    : { amount: qty, entryUnit: unit || "pcs" };
};
