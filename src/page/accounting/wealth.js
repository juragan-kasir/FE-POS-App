const MONEY = "page.accounting.money";
const MAX_AMOUNT = 2_147_483_647;

/** Choices for how long an asset lasts, in years (the server takes up to 20). */
export const ASSET_YEARS = [1, 2, 4, 5, 8, 10, 20];

export const perMonth = (price, months) => Math.round(price / months);

/** Locale key of what is still wrong, or "". */
export const amountProblem = (amount) =>
  !amount ? `${MONEY}.problem.amount` : amount > MAX_AMOUNT ? `${MONEY}.problem.tooLarge` : "";
export const dateProblem = (date, today, notBefore = "") =>
  !date || date > today
    ? `${MONEY}.problem.date`
    : date < notBefore
      ? `${MONEY}.problem.beforeOpening`
      : "";
