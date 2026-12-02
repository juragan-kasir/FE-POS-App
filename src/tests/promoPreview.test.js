import {
  computePromoPreview,
  promoPreviewRows,
  PREVIEW_SAMPLE_PRICES
} from "../page/promo/promoPreview";

describe("computePromoPreview", () => {
  test("percentage discount takes the percentage off the sample price", () => {
    const res = computePromoPreview({
      discountType: "percentage",
      discountValue: 10,
      basePrice: 50000
    });
    expect(res).toEqual({
      applicable: true,
      discount: 5000,
      finalPrice: 45000,
      reason: null
    });
  });

  test("percentage discount is capped by maxDiscount", () => {
    const res = computePromoPreview({
      discountType: "percentage",
      discountValue: 10,
      maxDiscount: 3000,
      basePrice: 50000
    });
    expect(res.discount).toBe(3000);
    expect(res.finalPrice).toBe(47000);
  });

  test("treats a zero maxDiscount as no cap", () => {
    const res = computePromoPreview({
      discountType: "percentage",
      discountValue: 10,
      maxDiscount: 0,
      basePrice: 50000
    });
    expect(res.discount).toBe(5000);
    expect(res.finalPrice).toBe(45000);
  });

  test("fixed discount subtracts the amount from the sample price", () => {
    const res = computePromoPreview({
      discountType: "fixed",
      discountValue: 7500,
      basePrice: 50000
    });
    expect(res.discount).toBe(7500);
    expect(res.finalPrice).toBe(42500);
  });

  test("fixed discount never makes the price negative", () => {
    const res = computePromoPreview({
      discountType: "fixed",
      discountValue: 60000,
      basePrice: 50000
    });
    expect(res.discount).toBe(50000);
    expect(res.finalPrice).toBe(0);
  });

  test("marks a sample as not applicable when it is below minPurchase", () => {
    const res = computePromoPreview({
      discountType: "percentage",
      discountValue: 10,
      minPurchase: 60000,
      basePrice: 50000
    });
    expect(res).toEqual({
      applicable: false,
      discount: 0,
      finalPrice: 50000,
      reason: "minPurchase"
    });
  });

  test("applies when the sample reaches minPurchase", () => {
    const res = computePromoPreview({
      discountType: "percentage",
      discountValue: 10,
      minPurchase: 60000,
      basePrice: 100000
    });
    expect(res.applicable).toBe(true);
    expect(res.discount).toBe(10000);
    expect(res.finalPrice).toBe(90000);
  });

  test("rounds fractional percentage discounts to whole rupiah", () => {
    const res = computePromoPreview({
      discountType: "percentage",
      discountValue: 12.5,
      basePrice: 33333
    });
    expect(res.discount).toBe(4167);
    expect(res.finalPrice).toBe(29166);
  });

  test("flags discount types without a numeric price as unsupported", () => {
    const res = computePromoPreview({
      discountType: "free_item",
      discountValue: 0,
      basePrice: 50000
    });
    expect(res.applicable).toBe(false);
    expect(res.reason).toBe("unsupported");
    expect(res.finalPrice).toBe(50000);
  });
});

describe("promoPreviewRows", () => {
  test("returns one row per sample price by default", () => {
    const rows = promoPreviewRows({ discountType: "fixed", discountValue: 5000 });
    expect(rows.map((r) => r.price)).toEqual(PREVIEW_SAMPLE_PRICES);
    expect(rows).toHaveLength(PREVIEW_SAMPLE_PRICES.length);
    expect(rows[0]).toMatchObject({ price: 25000, discount: 5000, finalPrice: 20000 });
  });

  test("accepts custom sample prices", () => {
    const rows = promoPreviewRows(
      { discountType: "percentage", discountValue: 20 },
      [10000, 40000]
    );
    expect(rows.map((r) => r.finalPrice)).toEqual([8000, 32000]);
  });
});
