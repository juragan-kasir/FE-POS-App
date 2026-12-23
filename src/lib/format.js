// UI-D4: the only place that formats money, quantities, dates and times.
// format.core.js is a copy of design/ui-kit/lib in the POS-APP repo.
import { formatQty, formatRupiah } from "./format.core";

export * from "./format.core";

// Price of one unit of stock (Rp 0,5 per gram): rounding it to a whole
// rupiah would show a wrong cost, so it keeps up to two decimals.
export const formatUnitCost = (value) => {
  const n = Number(value) || 0;
  const cents = Math.round(Math.abs(n) * 100) / 100;
  return Number.isInteger(cents) ? formatRupiah(n) : `${n < 0 ? "-" : ""}Rp ${formatQty(cents)}`;
};

// Chart axis label: Rp 1,5 Jt. No-break spaces, because charts wrap labels at spaces.
export const formatRupiahShort = (value, { million, thousand }) => {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1e6) return `Rp\u00a0${formatQty(Math.round(n / 1e5) / 10)}\u00a0${million}`;
  if (Math.abs(n) >= 1e3) return `Rp\u00a0${formatQty(Math.round(n / 1e3))}\u00a0${thousand}`;
  return formatRupiah(n);
};
