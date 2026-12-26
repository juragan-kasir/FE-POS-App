import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import CashPurchaseModal from "../components/purchase/CashPurchaseModal";
import { purchaseTotal, rowError } from "../components/purchase/cashPurchase";
import { getAllIngredients } from "@/services/ingredient";
import { addSupplier, getAllSupplier } from "@/services/supplier";
import { addPurchaseOrder } from "@/services/purchase-order";
import { addGoodsReceipt } from "@/services/goods-receipt";
import { recordPayment } from "@/services/purchase-payment";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, o) => (o ? `${k}:${Object.values(o).join("|")}` : k) })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/ingredient", () => ({ getAllIngredients: jest.fn() }));
jest.mock("@/services/supplier", () => ({ getAllSupplier: jest.fn(), addSupplier: jest.fn() }));
jest.mock("@/services/purchase-order", () => ({ addPurchaseOrder: jest.fn() }));
jest.mock("@/services/goods-receipt", () => ({ addGoodsReceipt: jest.fn() }));
jest.mock("@/services/purchase-payment", () => ({ recordPayment: jest.fn() }));
jest.mock("@/components/ui/combobox", () => ({
  Combobox: ({ id, options, value, onChange, disabled }) => (
    <select id={id} value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
      <option value="" />
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}));

const P = "page.purchaseOrder.cash";
const meat = {
  id: 5,
  name: "Daging",
  unit: "kg",
  baseUnit: "gram",
  conversionFactor: "1000.0000",
  stock: "500.0000",
  costPrice: 125000
};
const onClose = jest.fn();
const plain = (text) => text.replace(/\u00a0/g, " ");
const saveButton = () =>
  screen.getAllByRole("button").find((b) => plain(b.textContent).startsWith(`${P}.save`));

const open = async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <CashPurchaseModal stores={[{ id: 6, name: "Pusat" }]} onClose={onClose} />
      </QueryClientProvider>
    </MemoryRouter>
  );
  fireEvent.change(await screen.findByLabelText(`${P}.item:1`), { target: { value: "5" } });
};
const typeQty = (qty) =>
  fireEvent.change(screen.getByLabelText(`${P}.qty:kg`), { target: { value: qty } });

beforeEach(() => {
  jest.clearAllMocks();
  getAllIngredients.mockResolvedValue({ data: [meat] });
  getAllSupplier.mockResolvedValue({ data: [] });
  addSupplier.mockResolvedValue({ data: { id: 40 } });
  addPurchaseOrder.mockImplementation(async ({ items }) => ({
    data: { id: 90, finalAmount: "312500", items: items.map((i) => ({ ...i, id: 91 })) }
  }));
  addGoodsReceipt.mockResolvedValue({ data: { id: 1 } });
  recordPayment.mockResolvedValue({ data: { id: 1 } });
});

test("one save orders, receives and pays 2,5 kg at the last price", async () => {
  await open();
  typeQty("2,5");
  expect(plain(saveButton().textContent)).toBe(`${P}.save:Rp 312.500`);
  fireEvent.click(saveButton());
  await waitFor(() => expect(onClose).toHaveBeenCalled());

  expect(addSupplier).toHaveBeenCalledWith(
    expect.objectContaining({ store: [6], name: `${P}.marketSupplier:Pusat` })
  );
  expect(addPurchaseOrder.mock.calls[0][0].items).toEqual([
    expect.objectContaining({ ingredient: 5, supplier: 40, quantity: 2.5, conversionToBase: 1000 })
  ]);
  expect(addGoodsReceipt.mock.calls[0][0]).toMatchObject({
    purchaseOrderId: 90,
    items: [{ purchaseOrderItem: 91, qtyReceived: 2.5, costPrice: 125000 }]
  });
  expect(recordPayment.mock.calls[0][0]).toMatchObject({
    purchaseOrder: 90,
    supplier: 40,
    amount: 312500,
    paymentMethod: "cash"
  });
});

test("a failed payment is retried without ordering or receiving twice", async () => {
  recordPayment.mockRejectedValueOnce(new Error("offline"));
  await open();
  typeQty("2,5");
  fireEvent.click(saveButton());
  expect(await screen.findByRole("alert")).toHaveTextContent("offline");

  fireEvent.click(screen.getByText(`${P}.resume`));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(addPurchaseOrder).toHaveBeenCalledTimes(1);
  expect(addGoodsReceipt).toHaveBeenCalledTimes(1);
  expect(recordPayment).toHaveBeenCalledTimes(2);
  expect(recordPayment.mock.calls[1][0].idempotencyKey).toBe(
    recordPayment.mock.calls[0][0].idempotencyKey
  );
});

test("a supplier kept from an earlier trip is used again", async () => {
  getAllSupplier.mockResolvedValue({ data: [{ id: 7, name: `${P}.marketSupplier:Pusat` }] });
  await open();
  typeQty("1");
  fireEvent.click(saveButton());
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(addSupplier).not.toHaveBeenCalled();
  expect(addPurchaseOrder.mock.calls[0][0].items[0].supplier).toBe(7);
});

test("what the server would refuse is refused before anything is saved", () => {
  const pack = { ...meat, unit: "pack", conversionFactor: 10 };
  expect(rowError({ ingredient: meat, qty: 0, price: 1 })).toBe("qty");
  expect(rowError({ ingredient: pack, qty: 1.5, price: 1 })).toBe("whole");
  expect(rowError({ ingredient: meat, qty: 1.23456, price: 1 })).toBe("decimals");
  expect(rowError({ ingredient: meat, qty: 1000, price: 1 })).toBe("tooMuch");
  expect(rowError({ ingredient: meat, qty: 1, price: 0 })).toBe("price");
  expect(rowError({ ingredient: meat, qty: 0.35, price: 12345 })).toBeNull();
  expect(purchaseTotal([{ qty: 0.35, price: 12345 }])).toBe(4321);
});
