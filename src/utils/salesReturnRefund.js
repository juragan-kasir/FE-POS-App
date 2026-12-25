import { safeGet } from "@/lib/safe-lookup";

// "original" = refund each part in the tender it was paid with (BE G-02).
export const ORIGINAL_REFUND_METHOD = "original";
export const KNOWN_REFUND_METHODS = Object.freeze([
  ORIGINAL_REFUND_METHOD,
  "cash",
  "debit",
  "credit",
  "e-wallet",
  "other"
]);

const REFUND_METHOD_ALIASES = Object.freeze({
  tunai: "cash",
  ewallet: "e-wallet",
  "bank-transfer": "transfer"
});

export const normalizeRefundMethod = (method) => {
  const code = String(method || "")
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, "-");
  return safeGet(REFUND_METHOD_ALIASES, code, code);
};

export const refundMethodLabel = (method, t) => {
  const code = normalizeRefundMethod(method);
  if (KNOWN_REFUND_METHODS.includes(code)) return t(`page.salesReturn.method.${code}`);
  return method || "-";
};

// What the earlier, not rejected returns of this order already took, per
// order line, in value (before discount and tax) and in refunded rupiah.
export const earlierReturns = (order, returns) => {
  const lines = new Map((order?.items || []).map((line) => [Number(line.id), line]));
  const returnedQty = new Map();
  let value = 0;
  let refunded = 0;
  (returns || [])
    .filter((ret) => ret.status !== "rejected")
    .forEach((ret) => {
      refunded += Number(ret.refundAmount) || 0;
      (ret.items || []).forEach((item) => {
        const line = lines.get(Number(item.orderItem));
        if (!line) return;
        const qty = Number(item.qty) || 0;
        returnedQty.set(Number(line.id), (returnedQty.get(Number(line.id)) || 0) + qty);
        value += (Number(line.totalPrice) * qty) / (Number(line.quantity) || 1);
      });
    });
  return { returnedQty, value, refunded };
};

// Same rule as the server (BE pos.js returnSalesOrder): rounded on the
// running total of all returns, less what the earlier ones refund, so the
// screen never shows Rp1 more or less than the customer gets.
export const estimateRefund = (items, order, earlier = { value: 0, refunded: 0 }) => {
  const subTotal = Number(order?.subTotal) || 0;
  if (!(subTotal > 0) || items.length === 0) return 0;
  const value = items.reduce((sum, item) => sum + item.unitAmount * item.qty, earlier.value);
  const upTo = Math.round((value * (Number(order?.totalPrice) || 0)) / subTotal);
  return Math.max(0, upTo - earlier.refunded);
};

// The refund of each returned line, adding up to the refund exactly. The
// stored unit price is rounded, so 417 ml × Rp40 is not what was paid back.
export const refundLines = (ret) => {
  const items = ret?.items || [];
  const weights = items.map((item) => (Number(item.qty) || 0) * (Number(item.price) || 0));
  const whole = weights.reduce((sum, w) => sum + w, 0);
  const total = Number(ret?.refundAmount) || 0;
  let cum = 0;
  let given = 0;
  return items.map((item, i) => {
    cum += weights.at(i);
    const upTo = whole > 0 ? Math.round((total * cum) / whole) : 0;
    const amount = upTo - given;
    given = upTo;
    return { ...item, amount };
  });
};
