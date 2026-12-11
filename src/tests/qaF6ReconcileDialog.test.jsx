import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";

// F-6: the manual reconciliation dialog for an order the ledger cannot
// explain (G-19 `PUT /order/reconcile`). Two resolutions, mandatory reason.
//   accept_ledger      → trust the ledger, re-derive the payment status
//   record_settlement  → backfill the missing settlement with a real tender

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
if (!globalThis.ResizeObserver) globalThis.ResizeObserver = ResizeObserverStub;

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, o) => o?.defaultValue ?? k, i18n: { language: "id" } })
}));
jest.mock("@/services/order", () => ({ reconcileOrder: jest.fn() }));
jest.mock("@/hooks/useStorePaymentOptions", () => ({
  useStorePaymentOptions: () => [
    { key: "cash", paymentTypeId: null, type: "cash", label: "Tunai" },
    { key: "qris", paymentTypeId: 7, type: "qris", label: "QRIS" }
  ]
}));

import { reconcileOrder } from "@/services/order";
import ReconcileOrderDialog from "../components/organism/ReconcileOrderDialog";

const order = {
  id: 77,
  orderNumber: "INV-077",
  store: 1,
  status: "paid",
  paymentStatus: "paid",
  totalPrice: 10000
};

const openDialog = (props = {}) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ReconcileOrderDialog
        open
        onOpenChange={() => {}}
        order={order}
        store={order.store}
        {...props}
      />
    </QueryClientProvider>
  );

beforeEach(() => jest.clearAllMocks());

test("accept_ledger sends the resolution and a mandatory reason", async () => {
  reconcileOrder.mockResolvedValue({ data: { id: 77, resolution: "accept_ledger" } });
  const onReconciled = jest.fn();
  openDialog({ onReconciled });

  fireEvent.change(await screen.findByLabelText(/page.order.reconcile.reasonLabel/), {
    target: { value: "catatan ledger yang benar" }
  });
  fireEvent.click(screen.getByRole("button", { name: /page.order.reconcile.confirm/ }));

  await waitFor(() => expect(reconcileOrder).toHaveBeenCalledTimes(1));
  const payload = reconcileOrder.mock.calls[0][0];
  expect(payload).toMatchObject({
    id: 77,
    store: 1,
    resolution: "accept_ledger",
    reason: "catatan ledger yang benar"
  });
  // accept_ledger never sends tender fields.
  expect(payload.paymentMethod).toBeUndefined();
  expect(payload.cashAmount).toBeUndefined();
  await waitFor(() => expect(onReconciled).toHaveBeenCalled());
});

test("an empty reason blocks submit and shows the reason-required error", async () => {
  openDialog();

  fireEvent.click(await screen.findByRole("button", { name: /page.order.reconcile.confirm/ }));

  expect(await screen.findByText("page.order.reconcile.reasonRequired")).toBeInTheDocument();
  expect(reconcileOrder).not.toHaveBeenCalled();
});

test("record_settlement requires a method and sends the non-cash reference", async () => {
  reconcileOrder.mockResolvedValue({ data: { id: 77, resolution: "record_settlement" } });
  openDialog();

  fireEvent.change(await screen.findByLabelText(/page.order.reconcile.resolutionLabel/), {
    target: { value: "record_settlement" }
  });

  const method = await screen.findByLabelText(/page.order.reconcile.methodLabel/);
  fireEvent.change(method, { target: { value: "qris" } });

  fireEvent.change(await screen.findByLabelText(/page.order.reconcile.referenceLabel/), {
    target: { value: "TRX-998" }
  });
  fireEvent.change(screen.getByLabelText(/page.order.reconcile.reasonLabel/), {
    target: { value: "transfer masuk, baris hilang" }
  });
  fireEvent.click(screen.getByRole("button", { name: /page.order.reconcile.confirm/ }));

  await waitFor(() => expect(reconcileOrder).toHaveBeenCalledTimes(1));
  expect(reconcileOrder.mock.calls[0][0]).toMatchObject({
    id: 77,
    store: 1,
    resolution: "record_settlement",
    paymentMethod: "qris",
    typePaymentId: 7,
    referenceNumber: "TRX-998",
    reason: "transfer masuk, baris hilang"
  });
  // Cash detail is left to the server (it knows the live outstanding).
  expect(reconcileOrder.mock.calls[0][0].cashAmount).toBeUndefined();
});

test("record_settlement without a method blocks submit", async () => {
  openDialog();

  fireEvent.change(await screen.findByLabelText(/page.order.reconcile.resolutionLabel/), {
    target: { value: "record_settlement" }
  });
  fireEvent.change(screen.getByLabelText(/page.order.reconcile.reasonLabel/), {
    target: { value: "uang sudah diterima" }
  });
  fireEvent.click(screen.getByRole("button", { name: /page.order.reconcile.confirm/ }));

  expect(await screen.findByText("page.order.reconcile.methodRequired")).toBeInTheDocument();
  expect(reconcileOrder).not.toHaveBeenCalled();
});
