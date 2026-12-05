// G-01 (V1 gap register 2026-12-05; DR-23 §C, BA BR-PAY-010): the backend
// stores the ledger-derived payment state on order.paymentStatus. Since
// 2026-11-09 new orders carry `partially_paid` / `partially_refunded`;
// older rows may still carry the legacy `partial` (either meaning). Every
// screen asks these helpers instead of comparing strings, so a new state
// can never silently hide a button again.

export const PAYMENT_STATUS = Object.freeze({
  UNPAID: "unpaid",
  PARTIALLY_PAID: "partially_paid",
  PAID: "paid",
  PARTIALLY_REFUNDED: "partially_refunded",
  REFUNDED: "refunded",
  LEGACY_PARTIAL: "partial"
});

// Nothing collected yet (a missing status is treated as unpaid).
export const isUnpaid = (status) => !status || status === PAYMENT_STATUS.UNPAID;

// Some money in, some still due. A legacy `partial` in a collection
// context means a part-paid split bill.
export const isPartiallyPaid = (status) =>
  status === PAYMENT_STATUS.PARTIALLY_PAID || status === PAYMENT_STATUS.LEGACY_PARTIAL;

// Money is still due: the order belongs in the collection queue.
export const hasOutstanding = (status) => isUnpaid(status) || isPartiallyPaid(status);

// Fully collected, possibly refunded afterwards: a finished sale.
export const isSettled = (status) =>
  status === PAYMENT_STATUS.PAID ||
  status === PAYMENT_STATUS.PARTIALLY_REFUNDED ||
  status === PAYMENT_STATUS.REFUNDED;

// May take a (further) sales return — BA BR-RET-001: paid or partially
// refunded; the backend also accepts the legacy `partial`.
export const isReturnable = (status) =>
  status === PAYMENT_STATUS.PAID ||
  status === PAYMENT_STATUS.PARTIALLY_REFUNDED ||
  status === PAYMENT_STATUS.LEGACY_PARTIAL;
