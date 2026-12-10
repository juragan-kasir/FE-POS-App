// Stock quantities are DECIMAL columns (e.g. ingredient.stock is
// DECIMAL(10,4)), which the API returns as strings such as "400.0000".
// Shown raw, an Indonesian reader sees "400.0000" as four hundred thousand,
// and a digit-only input filter turns it into 4000000. Always read a
// quantity as a number and print it in id-ID notation.
export const toQuantity = (value) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

export const formatQuantity = (value) =>
  toQuantity(value).toLocaleString("id-ID", { maximumFractionDigits: 4 });

// Recipe (BOM) line quantities are DECIMAL(10,4) on the BE. People type
// "0,5" or "1.25"; keep up to four decimals and reject anything unusable
// (empty, non-numeric, zero/negative) so the row is flagged, not dropped.
export const parseDecimalQuantity = (value) => {
  const normalized = String(value ?? "")
    .trim()
    .replace(",", ".");
  if (!/^\d*(\.\d*)?$/.test(normalized) || normalized === "" || normalized === ".") return null;
  const n = Number(normalized);
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n * 10000) / 10000;
};

// BA DR-28 decision 4: a whole-number field (e.g. supplier min. order) keeps
// only the digits the user typed or pasted.
export const digitsOnly = (value) => String(value ?? "").replace(/\D/g, "");
