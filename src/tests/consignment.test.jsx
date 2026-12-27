import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import ReceiveConsignmentModal from "../page/consignment/ReceiveConsignmentModal";
import SettleConsignmentModal from "../page/consignment/SettleConsignmentModal";
import { receiveConsignment, settleConsignment } from "@/services/consignment";
import { getFullProductCatalog } from "@/services/product";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = jest.fn();
Object.defineProperty(globalThis, "crypto", { value: { randomUUID: () => "key-1" } });

jest.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (k, o) => (o ? `${k}:${o.total || o.value || o.margin || o.max || o.name || ""}` : k),
    i18n: { language: "id" }
  })
}));
jest.mock("sonner", () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock("@/services/consignment", () => ({
  receiveConsignment: jest.fn(),
  settleConsignment: jest.fn()
}));
jest.mock("@/services/product", () => ({ getFullProductCatalog: jest.fn() }));

const P = "page.consignment";
const nbsp = /\u00a0/g;
const show = (ui) =>
  render(
    <MemoryRouter>
      <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
    </MemoryRouter>
  );
const seen = (text) =>
  screen.getByText(
    (_, el) => el.children.length === 0 && el.textContent.replace(nbsp, " ") === text
  );

const fritters = {
  id: 9,
  consignorName: "Bu Sri",
  items: [
    { productId: 5, name: "Gorengan", qtyIn: 50, qtySold: 40, qtyRemaining: 10, unitCost: 1500 }
  ]
};

test("settling pays for what is gone and names what was never rung up", async () => {
  settleConsignment.mockResolvedValue({ data: { paidAmount: 63000 } });
  const onSaved = jest.fn();
  show(<SettleConsignmentModal consignment={fritters} onClose={jest.fn()} onSaved={onSaved} />);

  // Nothing counted yet: no amount to pay, no button.
  expect(screen.getByRole("button", { name: /consignment\.pay/ })).toBeDisabled();
  const left = screen.getByLabelText(`${P}.leftOf:Gorengan`);
  fireEvent.change(left, { target: { value: "11" } });
  seen(`${P}.tooMany:10`);
  expect(screen.getByRole("button", { name: /consignment\.pay/ })).toBeDisabled();

  fireEvent.change(left, { target: { value: "8" } });
  seen(`${P}.missing:Rp 3.000`);
  fireEvent.click(screen.getByRole("radio", { name: `${P}.keep` }));
  fireEvent.click(screen.getByRole("button", { name: /consignment\.pay/ }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(settleConsignment.mock.calls[0][0]).toEqual({
    id: 9,
    items: [{ productId: 5, qtyLeft: 8 }],
    paymentMethod: "drawer",
    keepLeftovers: true
  });
});

test("receiving offers products with their own stock only and shows the margin", async () => {
  receiveConsignment.mockResolvedValue({ data: {} });
  getFullProductCatalog.mockResolvedValue({
    data: [
      { id: 5, nameProduct: "Gorengan", price: 2000, inventoryMode: "stocked" },
      { id: 6, nameProduct: "Bakso", price: 20000, inventoryMode: "make_to_order" }
    ]
  });
  const onSaved = jest.fn();
  show(
    <ReceiveConsignmentModal
      stores={[{ id: 1, name: "Warung" }]}
      initialStore="1"
      consignors={["Bu Sri"]}
      onClose={jest.fn()}
      onSaved={onSaved}
    />
  );
  fireEvent.change(screen.getByLabelText(`${P}.consignor`), { target: { value: " Bu Sri " } });
  await waitFor(() => expect(screen.getByLabelText(`${P}.item`)).toBeEnabled());
  fireEvent.click(screen.getByLabelText(`${P}.item`));
  expect(screen.queryByText("Bakso")).toBeNull();
  fireEvent.click(await screen.findByText("Gorengan"));
  fireEvent.change(screen.getByLabelText(`${P}.qtyIn`), { target: { value: "50" } });
  fireEvent.change(screen.getByLabelText(`${P}.unitCost`), { target: { value: "1500" } });
  seen(`${P}.margin:Rp 500`);
  fireEvent.click(screen.getByRole("button", { name: "common.save" }));
  await waitFor(() => expect(onSaved).toHaveBeenCalled());
  expect(receiveConsignment.mock.calls[0][0]).toEqual({
    store: 1,
    consignorName: "Bu Sri",
    idempotencyKey: "key-1",
    items: [{ productId: 5, qty: 50, unitCost: 1500 }]
  });
});
