import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// F-6 (UX-POS-08): an order the ledger cannot explain blocks void with 409
// ORDER_UNRECONCILED. The detail page must show a clear message and a way
// out: a "Rekonsiliasi" action that opens the reconciliation dialog.

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, o) => o?.defaultValue ?? k, i18n: { language: "id" } })
}));
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: { id: 1, roleType: "admin", store: 1 } }]
}));
jest.mock("@/services/order", () => ({
  getOrderById: jest.fn(),
  updateOrderStatus: jest.fn(),
  reconcileOrder: jest.fn()
}));
jest.mock("@/services/split-bill", () => ({ getSplitBillByOrder: jest.fn() }));
jest.mock("@/services/sales-return", () => ({
  getSalesReturnById: jest.fn(),
  getAllSalesReturn: jest.fn(() => Promise.resolve({ data: [] }))
}));
jest.mock("@/queries/useLocations", () => ({
  useLocations: () => ({ data: { data: [{ id: 1, name: "Toko Pusat" }] } })
}));
jest.mock("@/hooks/useStorePaymentOptions", () => ({
  useStorePaymentOptions: () => [
    { key: "cash", paymentTypeId: null, type: "cash", label: "Tunai" },
    { key: "qris", paymentTypeId: 7, type: "qris", label: "QRIS" }
  ]
}));

import { getOrderById, updateOrderStatus } from "@/services/order";
import DetailOrder from "../page/order/DetailOrder";

const order = {
  id: 77,
  orderNumber: "INV-077",
  store: 1,
  status: "paid",
  paymentStatus: "paid",
  paymentMethod: "cash",
  totalPrice: 10000,
  subTotal: 10000,
  splitCount: 1,
  createdAt: "2026-10-29T03:00:00.000Z",
  items: [],
  statusHistory: []
};

const renderDetail = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/order/detail?id=77"]}>
        <Routes>
          <Route path="/order/detail" element={<DetailOrder />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );

beforeEach(() => jest.clearAllMocks());

test("void refused as ORDER_UNRECONCILED shows a clear message and a Rekonsiliasi action that opens the dialog", async () => {
  getOrderById.mockResolvedValue({ data: order });
  updateOrderStatus.mockRejectedValue({
    response: {
      status: 409,
      data: {
        code: "ORDER_UNRECONCILED",
        error: "This order has an unreconciled payment record"
      }
    }
  });

  renderDetail();

  // The paid sale offers void to an admin.
  fireEvent.click(await screen.findByRole("button", { name: /page.voidOrder.action/ }));

  fireEvent.change(await screen.findByLabelText(/page.voidOrder.reasonLabel/), {
    target: { value: "stok lama" }
  });
  fireEvent.click(screen.getByRole("button", { name: /page.voidOrder.confirm/ }));

  // Clear message instead of the generic "void failed".
  expect(await screen.findByText("page.voidOrder.unreconciled")).toBeInTheDocument();

  // The escape hatch: a Rekonsiliasi action.
  const reconcileAction = await screen.findByRole("button", {
    name: /page.voidOrder.reconcileAction/
  });
  fireEvent.click(reconcileAction);

  // The reconciliation dialog is now open.
  expect(await screen.findByText("page.order.reconcile.title")).toBeInTheDocument();
});
