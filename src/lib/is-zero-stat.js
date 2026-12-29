/** True for 0, "0", "Rp 0", "0 min": a card value that counts nothing. */
export const isZeroStat = (value) => {
  if (typeof value === "number") return value === 0;
  if (typeof value !== "string") return false;
  const digits = value.replace(/[^0-9]/g, "");
  return digits !== "" && Number(digits) === 0;
};
