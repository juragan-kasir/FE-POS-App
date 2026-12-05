// G-01 (V1 gap register 2026-12-05): screens must understand the ledger
// payment states the backend writes since 2026-11-09 (partially_paid,
// partially_refunded), not only the legacy `partial`.
jest.mock("@/utils/endpoints", () => ({ ENDPOINT: { BASE_URL: "http://api.test" } }));

import {
  hasOutstanding,
  isPartiallyPaid,
  isReturnable,
  isSettled,
  isUnpaid
} from "@/utils/paymentStatus";
import { canReturnOrder } from "@/page/order/DetailOrder";
import { KNOWN_REFUND_METHODS, ORIGINAL_REFUND_METHOD } from "@/utils/salesReturnRefund";

describe("payment status helpers", () => {
  test.each([
    [undefined, true, false, true, false, false],
    ["unpaid", true, false, true, false, false],
    ["partially_paid", false, true, true, false, false],
    ["partial", false, true, true, false, true],
    ["paid", false, false, false, true, true],
    ["partially_refunded", false, false, false, true, true],
    ["refunded", false, false, false, true, false]
  ])("%s", (status, unpaid, partlyPaid, outstanding, settled, returnable) => {
    expect(isUnpaid(status)).toBe(unpaid);
    expect(isPartiallyPaid(status)).toBe(partlyPaid);
    expect(hasOutstanding(status)).toBe(outstanding);
    expect(isSettled(status)).toBe(settled);
    expect(isReturnable(status)).toBe(returnable);
  });
});

describe("order detail return button", () => {
  test("offers a second return on a partially refunded order", () => {
    expect(canReturnOrder({ paymentStatus: "partially_refunded", status: "paid" })).toBe(true);
  });
  test("never on a cancelled or voided order", () => {
    expect(canReturnOrder({ paymentStatus: "paid", status: "void" })).toBe(false);
  });
  test("not on a fully refunded order", () => {
    expect(canReturnOrder({ paymentStatus: "refunded", status: "paid" })).toBe(false);
  });
});

describe("refund method", () => {
  test("the original-tender option is a known method", () => {
    expect(ORIGINAL_REFUND_METHOD).toBe("original");
    expect(KNOWN_REFUND_METHODS).toContain("original");
  });
});
