// "5" → "Meja 5"; a table already named "Meja 5" keeps its name.
export const withTableWord = (name, t) => {
  const word = t("page.cashier.orderQueue.table");
  const label = String(name ?? "").trim();
  return /^(meja|table)\b/i.test(label) ? label : `${word} ${label}`;
};
