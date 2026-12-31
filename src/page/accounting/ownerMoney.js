import { formatDateOnly } from "@/utils/dateOnly";

// BR-FIN-018: what an owner does with money besides selling and spending.
export const MONEY_KINDS = ["draw", "capital", "transfer", "other_income"];
export const takesOut = (kind) => kind === "draw" || kind === "transfer";
export const putsIn = (kind) => kind !== "draw";

/** The drawer can only be picked while it is open. */
export const placesFor = (drawerOpen) =>
  drawerOpen ? ["drawer", "cash", "bank"] : ["cash", "bank"];

export const usesDrawer = (d) =>
  (takesOut(d.kind) && d.from === "drawer") || (putsIn(d.kind) && d.to === "drawer");

/** Leaves the business = -1, comes in = 1, only moves = 0. */
export const moneySign = (kind) => (kind === "draw" ? -1 : kind === "transfer" ? 0 : 1);

const MAX_AMOUNT = 2_147_483_647;

/** Locale key (under page.accounting.money.problem) of what is still wrong, or "". */
export const moneyProblem = (d, today, openedOn = "") => {
  if (!d.amount) return "amount";
  if (d.amount > MAX_AMOUNT) return "tooLarge";
  if (d.kind === "transfer" && d.from === d.to) return "samePlace";
  if (d.kind === "other_income" && !d.notes.trim()) return "source";
  if (usesDrawer(d)) return "";
  if (!d.date || d.date > today) return "date";
  if (d.date < openedOn) return "beforeOpening";
  return "";
};

export const toMoneyInput = (d, today, idempotencyKey) => ({
  kind: d.kind,
  amount: d.amount,
  ...(takesOut(d.kind) ? { from: d.from } : {}),
  ...(putsIn(d.kind) ? { to: d.to } : {}),
  date: usesDrawer(d) ? today : d.date,
  notes: d.notes.trim(),
  idempotencyKey
});

export const shiftMonth = (month, by) => {
  const [year, m] = month.split("-").map(Number);
  return formatDateOnly(new Date(year, m - 1 + by, 1)).slice(0, 7);
};

export const monthRange = (month) => {
  const [year, m] = month.split("-").map(Number);
  return { startDate: `${month}-01`, endDate: formatDateOnly(new Date(year, m, 0)) };
};

const KNOWN_ERRORS = [
  "DRAWER_CLOSED",
  "ALREADY_CANCELLED",
  "INVALID_STATE",
  "NOT_FOUND",
  "DRAWER_IS_TODAY",
  "BEFORE_OPENING_BALANCE",
  "BEFORE_DEPRECIATION",
  "NOT_IN_OPENING_BALANCE",
  "MORE_THAN_OPENING_BALANCE",
  "LOAN_HAS_PAYMENTS",
  "ALREADY_DISPOSED",
  "MORE_THAN_OWED"
];

/** Locale key for a refused or lost request. Only a form can be sent again (`resend`). */
export const moneyErrorKey = (err, { resend = false } = {}) => {
  const code = err?.response?.data?.code;
  if (KNOWN_ERRORS.includes(code)) return `page.accounting.money.error.${code}`;
  return `page.accounting.money.error.${resend && !err?.response ? "offline" : "other"}`;
};
