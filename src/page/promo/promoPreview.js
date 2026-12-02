export const PREVIEW_SAMPLE_PRICES = [25000, 50000, 100000];

export const PREVIEW_REASON = Object.freeze({
  MIN_PURCHASE: "minPurchase",
  UNSUPPORTED: "unsupported"
});

const PERCENT_DIVISOR = 100;

const toPositiveNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const toOptionalNumber = (value) => {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const rawDiscountFor = ({ discountType, base, value, max }) => {
  if (discountType === "percentage") {
    const raw = (base * value) / PERCENT_DIVISOR;
    return max === null ? raw : Math.min(raw, max);
  }
  if (discountType === "fixed") return value;
  return null;
};

export function computePromoPreview({
  discountType = "percentage",
  discountValue = 0,
  maxDiscount = null,
  minPurchase = 0,
  basePrice = 0
} = {}) {
  const base = toPositiveNumber(basePrice);
  const value = toPositiveNumber(discountValue);
  const min = toPositiveNumber(minPurchase);
  const max = toOptionalNumber(maxDiscount);

  if (min > 0 && base < min) {
    return {
      applicable: false,
      discount: 0,
      finalPrice: base,
      reason: PREVIEW_REASON.MIN_PURCHASE
    };
  }

  const rawDiscount = rawDiscountFor({ discountType, base, value, max });
  if (rawDiscount === null) {
    return { applicable: false, discount: 0, finalPrice: base, reason: PREVIEW_REASON.UNSUPPORTED };
  }

  const discount = Math.min(Math.round(rawDiscount), base);
  return { applicable: true, discount, finalPrice: base - discount, reason: null };
}

export function promoPreviewRows(config, samples = PREVIEW_SAMPLE_PRICES) {
  return samples.map((price) => ({
    price,
    ...computePromoPreview({ ...config, basePrice: price })
  }));
}
