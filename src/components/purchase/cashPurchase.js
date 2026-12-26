import { addGoodsReceipt } from "@/services/goods-receipt";
import { addPurchaseOrder } from "@/services/purchase-order";
import { recordPayment } from "@/services/purchase-payment";
import { addSupplier, getAllSupplier } from "@/services/supplier";
import { newIdempotencyKey } from "@/utils/paymentIdempotency";

// "Bought it myself": no supplier to pick, one is kept per outlet.
export const MARKET = "market";

// Units a receipt may split (BE utils/unit.js); anything else is counted.
const MEASURED =
  /^(kg|kilograms?|g|gram|gramm|l|liter|litre|ml|milliliter|millilitre|m|meter|metre|cm|centimeter|centimetre|mm|millimeter|millimetre)$/i;
// ingredient.stock is DECIMAL(10,4).
const MAX_STOCK = 999999;

const factorOf = (ingredient) => Number(ingredient?.conversionFactor) || 1;

// Why a line cannot be saved yet, or null.
export const rowError = ({ ingredient, qty, price }) => {
  if (!ingredient || !(qty > 0)) return "qty";
  if (!MEASURED.test(ingredient.unit) && !Number.isInteger(qty)) return "whole";
  if (Math.abs(qty * 1e4 - Math.round(qty * 1e4)) > 1e-6) return "decimals";
  if (Number(ingredient.stock) + qty * factorOf(ingredient) > MAX_STOCK) return "tooMuch";
  if (!(price > 0)) return "price";
  return null;
};

export const purchaseTotal = (lines) =>
  Math.round(lines.reduce((sum, { qty, price }) => sum + qty * price, 0));

export const newPurchase = () => ({
  supplierId: null,
  order: null,
  received: false,
  receiptKey: newIdempotencyKey(),
  paymentKey: newIdempotencyKey()
});

const marketSupplier = async (store, name) => {
  const found = await getAllSupplier({ store, limit: 999, search: name, status: "active" });
  const existing = (found?.data || []).find((s) => s.name.toLowerCase() === name.toLowerCase());
  if (existing) return existing.id;
  // A phone is required and unique per business; the market has none.
  const created = await addSupplier({
    store: [store],
    name,
    phone: `-${store}`,
    status: "active",
    paymentType: "cbd"
  });
  return created.data.id;
};

/**
 * Order → receive → pay, with the same requests as the three screens.
 * `done` remembers each accepted step, so pressing save again after a failure
 * never orders, receives or pays twice.
 */
export const savePurchase = async (done, { store, supplier, marketName, method, lines }) => {
  if (!done.order) {
    done.supplierId =
      supplier === MARKET ? await marketSupplier(store, marketName) : Number(supplier);
    const res = await addPurchaseOrder({
      store,
      status: "ordered",
      items: lines.map(({ ingredient, qty, price }) => ({
        ingredient: ingredient.id,
        ingredientName: ingredient.name,
        supplier: done.supplierId,
        quantity: qty,
        price,
        unit: ingredient.unit,
        conversionToBase: factorOf(ingredient)
      }))
    });
    done.order = res.data;
  }
  const { order } = done;
  if (!done.received) {
    await addGoodsReceipt({
      store,
      purchaseOrderId: order.id,
      supplier: done.supplierId,
      status: "completed",
      idempotencyKey: done.receiptKey,
      items: order.items.map((item) => ({
        purchaseOrderItem: item.id,
        ingredient: item.ingredient,
        ingredientName: item.ingredientName,
        qtyReceived: Number(item.quantity),
        unit: item.unit,
        costPrice: Number(item.price),
        conversionToBase: Number(item.conversionToBase)
      }))
    });
    done.received = true;
  }
  const total = Number(order.finalAmount);
  await recordPayment({
    store,
    purchaseOrder: order.id,
    supplier: done.supplierId,
    paymentMethod: method,
    amount: total,
    idempotencyKey: done.paymentKey
  });
  return { total };
};
