// E-39 (RV4): input nominal kas (buka/tutup/mutasi). Angka harus bulat rupiah.
// Koma/titik diikuti 1-2 digit di akhir (mis. "1,25" / "100.50") adalah desimal
// -> ditolak dengan pesan, bukan diam-diam diubah. Pemisah ribuan ("100.000")
// tetap diterima.
export const MONEY_DECIMAL_ERROR_KEY = "page.cashRegister.invalidDecimalAmount";

export const hasDecimalTail = (raw) => /[.,]\d{1,2}$/.test(String(raw ?? "").trim());

export const sanitizeMoneyInput = (raw) =>
  String(raw ?? "")
    .replace(/[^0-9.,]/g, "")
    .replace(/^[.,]+/, "")
    .slice(0, 20);

export const moneyDigits = (raw) => String(raw ?? "").replace(/[^0-9]/g, "");

export const parseMoneyInput = (raw) => (hasDecimalTail(raw) ? 0 : Number(moneyDigits(raw)) || 0);

export const formatMoneyInput = (raw) => {
  if (raw === "" || raw == null) return "";
  if (hasDecimalTail(raw)) return String(raw);
  const digits = moneyDigits(raw);
  return digits ? "Rp " + Number(digits).toLocaleString("id-ID") : "";
};
