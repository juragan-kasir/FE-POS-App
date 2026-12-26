import i18next from "i18next";

// Dates and times follow the UI language; money and quantities keep the
// Indonesian format (Rp 1.250.000) in both languages.
export const dateLocale = () => (i18next.language?.startsWith("en") ? "en-US" : "id-ID");

const DATE_SHORT = { day: "2-digit", month: "short", year: "numeric" };
const TIME_SHORT = { hour: "2-digit", minute: "2-digit", hour12: false };

const toValidDate = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

// "26 Des 2026" (id) / "Dec 26, 2026" (en), in the browser's time zone.
export const formatDateShort = (value) => {
  const date = toValidDate(value);
  return date ? date.toLocaleDateString(dateLocale(), DATE_SHORT) : "";
};

export const formatDateTimeShort = (value) => {
  const date = toValidDate(value);
  if (!date) return "";
  return `${formatDateShort(date)}, ${date.toLocaleTimeString(dateLocale(), TIME_SHORT)}`;
};
