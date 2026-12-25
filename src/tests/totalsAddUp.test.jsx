import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import fs from "fs";
import { QueryClient, QueryClientProvider } from "react-query";
import CartPanel from "../page/cashier/components/CartPanel";
import CreateSalesReturn from "../page/sales-return/CreateSalesReturn";
import DetailSalesReturn from "../page/sales-return/DetailSalesReturn";
import { buildReceiptModel } from "@/utils/receiptDocument";
import { generateESCPOS } from "@/utils/thermalPrint";
import * as refund from "@/utils/salesReturnRefund";
import { getOrderById } from "@/services/order";
import { getAllSalesReturn, getSalesReturnById } from "@/services/sales-return";

// What the cashier, the customer and the paper show must add up to the
// rupiah that is collected or paid back.

jest.mock("react-router-dom", () => ({
  Link: ({ children }) => <a href="/">{children}</a>,
  useSearchParams: () => [new URLSearchParams("orderId=1&id=7"), jest.fn()],
  useNavigate: () => jest.fn()
}));
jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key, opts) => (typeof opts === "string" ? opts : key) })
}));
jest.mock("react-cookie", () => ({ useCookies: () => [{ user: { id: 42 } }] }));
jest.mock("@/services/order", () => ({
  getOrderById: jest.fn(),
  getOrdersByStore: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/sales-return", () => ({
  returnOrder: jest.fn(),
  getAllSalesReturn: jest.fn(),
  getSalesReturnById: jest.fn()
}));
jest.mock("@/services/type-payment", () => ({
  getAllTypePayment: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/services/inventory", () => ({
  getBatches: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock(
  "@/components/ui/PageHeader",
  () =>
    function PageHeaderStub() {
      return null;
    }
);

const rupiah = (text) => Number(String(text).replace(/[^\d-]/g, ""));

test("the cart total includes the service charge checkout collects", () => {
  render(
    <CartPanel
      items={[
        { cartKey: "1_", id: 1, nameProduct: "Wedang", price: 20750, count: 1, totalPrice: 20750 }
      ]}
      subtotal={20750}
      totalItems={1}
      taxRate={0.11}
      taxAmount={2283}
      serviceChargeRate={5}
      serviceChargeAmount={1038}
      onIncrement={jest.fn()}
      onDecrement={jest.fn()}
      onDelete={jest.fn()}
      onCheckout={jest.fn()}
    />
  );
  expect(screen.getByText("Rp 1.038")).toBeInTheDocument();
  expect(screen.getByText("Rp 24.071")).toBeInTheDocument();
});

describe("receipt", () => {
  const data = {
    items: [{ name: "Wedang", qty: 250, unit: "ml", price: 37, total: 9250 }],
    subtotal: 20750,
    discount: 750,
    tax: 2200,
    serviceCharge: 1000,
    redeemedPoints: 200,
    total: 23000
  };

  test("the rows above the total add up to it", () => {
    const model = buildReceiptModel(data);
    const [subtotal, discount, tax, service, before, points] = model.totals.map(([, v]) =>
      rupiah(v)
    );
    expect(subtotal + discount + tax + service).toBe(before);
    expect(before + points).toBe(rupiah(model.grandTotal[1]));
  });

  test("an amount sold per ml names its unit, a piece does not", () => {
    expect(generateESCPOS(data)).toContain("250 ml x Rp37");
    const pieces = { ...data, items: [{ name: "Roti", qty: 2, unit: "pcs", price: 5000 }] };
    expect(generateESCPOS(pieces)).toContain("2 x Rp5.000");
  });
});

describe("return", () => {
  const order = {
    id: 1,
    orderNumber: "ORD-1",
    paymentStatus: "paid",
    paymentMethod: "cash",
    subTotal: 10000,
    totalPrice: 11599,
    items: [
      {
        id: 9,
        product: 5,
        productName: "Wedang",
        quantity: 300,
        price: 33,
        totalPrice: 10000,
        unit: "ml"
      }
    ]
  };
  const part = (refundAmount, status = "approved") => ({
    status,
    refundAmount,
    items: [{ orderItem: 9, qty: 100 }]
  });

  test("three equal parts pay back exactly what was paid", () => {
    const line = [{ unitAmount: 10000 / 300, qty: 100 }];
    const first = refund.estimateRefund(line, order, refund.earlierReturns(order, []));
    const second = refund.estimateRefund(line, order, refund.earlierReturns(order, [part(first)]));
    const third = refund.estimateRefund(
      line,
      order,
      refund.earlierReturns(order, [part(first), part(second), part(5000, "rejected")])
    );
    expect(first + second + third).toBe(11599);
  });

  test("the lines of a return add up to its refund", () => {
    const lines = refund.refundLines({
      refundAmount: 32826,
      items: [
        { qty: 417, price: 40 },
        { qty: 1, price: 16181 }
      ]
    });
    expect(lines.reduce((sum, line) => sum + line.amount, 0)).toBe(32826);
  });

  test("a quantity is typed, up to what earlier returns left", async () => {
    getOrderById.mockResolvedValue({ data: order });
    getAllSalesReturn.mockResolvedValue({ data: [part(3866)] });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CreateSalesReturn />
      </QueryClientProvider>
    );
    await screen.findByText(/200 ml/);
    fireEvent.click(screen.getByText(/page.salesReturn.create.add/));
    const input = screen.getByLabelText("page.salesReturn.create.qtyInput");
    fireEvent.change(input, { target: { value: "150" } });
    fireEvent.blur(input);
    expect(screen.getByText(/× 150 ml/)).toHaveTextContent("Rp 5.000");
    fireEvent.change(input, { target: { value: "201" } });
    fireEvent.blur(input);
    expect(input).toHaveValue("150");
    fireEvent.click(screen.getByText("page.salesReturn.create.returnAll"));
    expect(input).toHaveValue("200");
  });

  test("the detail names the person and the sold unit", async () => {
    getOrderById.mockResolvedValue({ data: order });
    getSalesReturnById.mockResolvedValue({
      data: {
        id: 7,
        order: 1,
        status: "approved",
        refundAmount: 3866,
        returnedBy: 11,
        returnedByData: { id: 11, fullName: "Kasir Satu" },
        items: [{ id: 1, orderItem: 9, qty: 100, price: 33, unit: "pcs" }]
      }
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <DetailSalesReturn />
      </QueryClientProvider>
    );
    expect(await screen.findByText("Kasir Satu")).toBeInTheDocument();
    expect(await screen.findByText("ml")).toBeInTheDocument();
    expect(screen.getAllByText("Rp 3.866").length).toBe(2);
  });
});

test.each([
  ["id", "src/i18n/id.json", "public/locales/id/translation.json"],
  ["en", "src/i18n/en.json", "public/locales/en/translation.json"]
])("no %s text is missing from the dictionary the app loads", (_lng, mirror, runtime) => {
  const has = new Set(Object.keys(JSON.parse(fs.readFileSync(runtime, "utf8"))));
  const missing = Object.keys(JSON.parse(fs.readFileSync(mirror, "utf8"))).filter(
    (key) => !has.has(key)
  );
  expect(missing).toEqual([]);
});
