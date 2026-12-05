export const CASHIER_ORDER_QUEUE_STATUSES = Object.freeze([
  "pending",
  "confirmed",
  "preparing",
  "ready",
  "served"
]);

export const ORDER_PAYMENT_STATUS = Object.freeze({
  unpaid: "unpaid",
  partial: "partial",
  partiallyPaid: "partially_paid",
  paid: "paid",
  partiallyRefunded: "partially_refunded",
  refunded: "refunded"
});
