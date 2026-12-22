import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "react-query";
import ReceiptModal from "../page/cashier/components/ReceiptModal";
import { createSplitBill, getSplitBillByOrder, cancelSplitBill } from "../services/split-bill";

jest.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k, opts) => (opts?.count != null ? `${k}:${opts.count}` : k) })
}));

jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn(), warning: jest.fn() }
}));

jest.mock("@/utils/thermalPrint", () => ({ printReceipt: jest.fn() }));

jest.mock("@/services/invoice", () => ({
  getInvoiceSetting: jest.fn(() => Promise.resolve({ data: {} }))
}));
jest.mock("@/services/location", () => ({
  getLocationById: jest.fn(() => Promise.resolve({ data: {} }))
}));
jest.mock("@/services/general", () => ({
  getProvinces: jest.fn(() => Promise.resolve([])),
  getCities: jest.fn(() => Promise.resolve([])),
  getDistricts: jest.fn(() => Promise.resolve([])),
  getVillages: jest.fn(() => Promise.resolve([])),
  getPostalCode: jest.fn(() => Promise.resolve([]))
}));
jest.mock("@/services/type-payment", () => ({
  getAllTypePayment: jest.fn(() =>
    Promise.resolve({
      data: [
        { id: 1, type: "cash", name: "Cash", status: "active" },
        { id: 2, type: "qris", name: "QRIS", status: "active" }
      ]
    })
  )
}));

jest.mock("@/services/order", () => ({ getOrderById: jest.fn(() => Promise.resolve({})) }));
jest.mock("../services/split-bill", () => ({
  createSplitBill: jest.fn(() => Promise.resolve({ data: [] })),
  getSplitBillByOrder: jest.fn(),
  paySplitBill: jest.fn(),
  cancelSplitBill: jest.fn(),
  mergeSplitBills: jest.fn()
}));

// Radix Select needs pointer-capture APIs jsdom doesn't implement.
jest.mock("@/components/ui/select", () => ({
  Select: ({ value, onValueChange, children }) => (
    <select
      aria-label="split-pay-method"
      value={value}
      onChange={(e) => onValueChange(e.target.value)}>
      <option value="" />
      {children}
    </select>
  ),
  SelectTrigger: ({ children }) => <>{children}</>,
  SelectValue: () => null,
  SelectContent: ({ children }) => <>{children}</>,
  SelectItem: ({ value, children }) => <option value={value}>{children}</option>
}));

let mockCookieUser = { id: 1, roleType: "admin", store: 7 };
jest.mock("react-cookie", () => ({
  useCookies: () => [{ user: mockCookieUser, activeStore: 7 }]
}));

// E-51 (audit 2026-12-16): split 3 → pay #1 → cancel #3 → pay #2 left
// Rp 5.500 owed while the dialog said "all splits are paid" and offered no
// way to collect it. The BE now reports `outstanding` and `unallocated`.

const orderData = {
  id: 601,
  orderNumber: "ORD-601",
  total: 16500,
  items: [],
  paymentStatus: "partially_paid"
};
const R = "page.cashier.receipt";

const renderModal = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false }, mutations: { retry: false } }
        })
      }>
      <ReceiptModal data={orderData} onClose={jest.fn()} onNewTransaction={jest.fn()} />
    </QueryClientProvider>
  );

const paidTwo = (summary) => ({
  data: {
    splits: [
      { id: 1, splitNumber: "SPL001", amount: 5500, status: "paid" },
      { id: 2, splitNumber: "SPL002", amount: 5500, status: "paid" }
    ],
    summary: { totalSplits: 2, totalPaid: 11000, totalPending: 0, ...summary }
  }
});

beforeEach(() => {
  jest.clearAllMocks();
  mockCookieUser = { id: 1, roleType: "admin", store: 7 };
});

test("no pending split but money still owed: not 'all paid', and the remainder can be split off", async () => {
  getSplitBillByOrder.mockResolvedValue(paidTwo({ outstanding: 5500, unallocated: 5500 }));
  createSplitBill.mockResolvedValue({ data: [] });
  renderModal();

  expect(await screen.findByText(`${R}.splitUnallocated`)).toBeInTheDocument();
  expect(screen.queryByText(`${R}.splitAllPaid`)).not.toBeInTheDocument();

  fireEvent.click(screen.getByText(`${R}.splitCreateRemainder`));
  await waitFor(() => expect(createSplitBill).toHaveBeenCalledTimes(1));
  expect(createSplitBill.mock.calls[0][0]).toMatchObject({ order: 601, items: [{ amount: 5500 }] });
});

test("nothing owed: 'all paid' and no remainder action", async () => {
  getSplitBillByOrder.mockResolvedValue(paidTwo({ outstanding: 0, unallocated: 0 }));
  renderModal();
  expect(await screen.findByText(`${R}.splitAllPaid`)).toBeInTheDocument();
  expect(screen.queryByText(`${R}.splitCreateRemainder`)).not.toBeInTheDocument();
});

test("an older BE without `outstanding` keeps the old 'all paid' line", async () => {
  getSplitBillByOrder.mockResolvedValue(paidTwo({}));
  renderModal();
  expect(await screen.findByText(`${R}.splitAllPaid`)).toBeInTheDocument();
});

test("cancelling a split asks first; nothing is cancelled until confirmed", async () => {
  getSplitBillByOrder.mockResolvedValue({
    data: {
      splits: [{ id: 3, splitNumber: "SPL003", amount: 5500, status: "pending" }],
      summary: {
        totalSplits: 1,
        totalPaid: 0,
        totalPending: 5500,
        outstanding: 5500,
        unallocated: 0
      }
    }
  });
  cancelSplitBill.mockResolvedValue({});
  renderModal();
  await screen.findByText("SPL003");

  fireEvent.click(screen.getByLabelText(`${R}.splitCancel`));
  expect(cancelSplitBill).not.toHaveBeenCalled();
  expect(screen.getByText(`${R}.splitCancelConfirm`)).toBeInTheDocument();

  fireEvent.click(screen.getByText(`${R}.splitCancelNo`));
  expect(screen.queryByText(`${R}.splitCancelConfirm`)).not.toBeInTheDocument();
  expect(cancelSplitBill).not.toHaveBeenCalled();

  fireEvent.click(screen.getByLabelText(`${R}.splitCancel`));
  fireEvent.click(screen.getByText(`${R}.splitCancelYes`));
  await waitFor(() => expect(cancelSplitBill).toHaveBeenCalledWith(3));
});

// RV6-22 / E-53: the receipt itself says what is paid and what is still owed.
test("a partly paid order prints paid and remaining on the receipt", async () => {
  getSplitBillByOrder.mockResolvedValue(paidTwo({ outstanding: 5500, unallocated: 5500 }));
  renderModal();
  const paper = await screen.findByTestId("receipt-paper");
  await waitFor(() => expect(paper).toHaveTextContent(`${R}.remainingRp5.500`));
  expect(paper).toHaveTextContent(`${R}.paidRp11.000`);
});

test("a settled order prints no remaining amount", async () => {
  getSplitBillByOrder.mockResolvedValue(paidTwo({ outstanding: 0, unallocated: 0 }));
  renderModal();
  expect(await screen.findByText(`${R}.splitAllPaid`)).toBeInTheDocument();
  expect(screen.getByTestId("receipt-paper")).not.toHaveTextContent(`${R}.remaining`);
});
