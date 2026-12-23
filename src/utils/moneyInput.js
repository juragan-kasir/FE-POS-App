import { formatRupiah } from "@/lib/format";
// E-39 / E-43 (RV5): nominal kas (buka/tutup/mutasi) harus bulat rupiah.
// `raw` menyimpan angka/pemisah yang benar-benar diketik user; titik ribuan
// yang kita sisipkan tidak pernah masuk `raw`. Pemisah yang diketik tetap
// tampil dan ditolak. Tempelan "100.000" dinormalkan jadi 100000.
export const MONEY_DECIMAL_ERROR_KEY = "page.cashRegister.invalidDecimalAmount";

export const hasDecimalTail = (raw) => /[.,]\d{1,2}$/.test(String(raw ?? "").trim());

export const sanitizeMoneyInput = (raw) =>
  String(raw ?? "")
    .replace(/[^0-9.,]/g, "")
    .replace(/^[.,]+/, "")
    .slice(0, 20);

export const moneyDigits = (raw) => String(raw ?? "").replace(/[^0-9]/g, "");

export const isMoneyInputInvalid = (raw) => {
  const text = String(raw ?? "");
  return text !== "" && !/^\d+$/.test(text);
};

export const parseMoneyInput = (raw) => (hasDecimalTail(raw) ? 0 : Number(moneyDigits(raw)) || 0);

const stripMoneyPrefix = (value) =>
  String(value ?? "")
    .replace(/^\s*rp\.?\s*/i, "")
    .trim();

const lastDigitIndex = (text) => {
  for (let i = text.length - 1; i >= 0; i -= 1) if (/\d/.test(text[i])) return i;
  return -1;
};

const parseReplacement = (text) => {
  if (/^\d+$/.test(text)) return text;
  if (/^\d{1,3}(\.\d{3})+$/.test(text)) return text.replace(/\./g, "");
  return text.replace(/[^0-9.,]/g, "").replace(/^[.,]+/, "");
};

const removeFromRaw = (raw, removed) => {
  let result = String(raw ?? "");
  for (let i = removed.length - 1; i >= 0; i -= 1) {
    const char = removed[i];
    if (/\d/.test(char)) {
      const index = lastDigitIndex(result);
      if (index >= 0) result = result.slice(0, index) + result.slice(index + 1);
    } else if ((char === "." || char === ",") && result.endsWith(char)) {
      result = result.slice(0, -1);
    }
  }
  return result;
};

const countDots = (text) => (text.match(/\./g) ?? []).length;

const hasPresentationDotsOnly = (prevDisplay, next) => {
  if (!/^\d+(?:\.\d+)*$/.test(next)) return false;
  return countDots(next) <= countDots(prevDisplay);
};

export const resolveMoneyInput = (prevRaw, nextValue) => {
  const prev = String(prevRaw ?? "");
  const prevDisplay = stripMoneyPrefix(formatMoneyInput(prev));
  const next = stripMoneyPrefix(nextValue);

  if (next === prevDisplay) return prev;
  if (prevDisplay === "") return parseReplacement(next);
  if (next.startsWith(prevDisplay)) return prev + next.slice(prevDisplay.length);
  if (prevDisplay.startsWith(next)) return removeFromRaw(prev, prevDisplay.slice(next.length));
  if (hasPresentationDotsOnly(prevDisplay, next)) return next.replace(/\./g, "");
  return parseReplacement(next);
};

export const formatMoneyInput = (raw) => {
  const text = String(raw ?? "");
  if (text === "") return "";
  if (/^\d+$/.test(text)) return formatRupiah(text);
  return text;
};
